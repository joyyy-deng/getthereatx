<?php
/**
 * WP admin → Featured Posts: one page for every hand-picked list of posts on the site.
 *
 * - Home "New to this?" ([gtatx_new_to_this]): rows, each a post or External resource with
 *   its row name, an optional line and optional link text, in order.
 * - Home "See what's going on in Austin." ([gtatx_happening]): two items with a picture.
 * - Commute quiz ([gtatx_quiz]): up to three posts per commute style, best match first.
 *
 * Anything left empty falls back on its own (the rules are written under each section on the
 * page, and match src/lib/directoryItems.ts). Directory tags stay on each post.
 *
 * Everything is one option, gtatx_featured:
 *   new_to_this: [ { id, title, body, link } ], happening: [ id ], quiz: { style id: [ id ] }.
 * The first time it is read it is filled from the old per-post "Show on Home" / "Show in
 * New to this?" boxes, else from the starter list (data/directory-seed.json).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const GTATX_FEATURED_OPTION = 'gtatx_featured';
/** How many ticked posts the first fill takes over for "New to this?" (the old per-post boxes). */
const GTATX_FEATURED_GUIDE_ROWS = 8;
/** "New to this?" rows the page starts with; staff add or delete rows from there (Joy, 2026-12-01). */
const GTATX_FEATURED_GUIDE_START_ROWS = 5;
const GTATX_FEATURED_HAPPENING = 2;
const GTATX_FEATURED_QUIZ_POSTS = 3;

/** The starter list (data/directory-seed.json), or an empty array. */
function gtatx_featured_seed() {
	static $seed = null;
	if ( null === $seed ) {
		$file = plugin_dir_path( GTATX_TOOLS_FILE ) . 'data/directory-seed.json';
		$seed = file_exists( $file ) ? json_decode( (string) file_get_contents( $file ), true ) : null; // phpcs:ignore WordPress.WP.AlternativeFunctions
		$seed = is_array( $seed ) ? $seed : array();
	}
	return $seed;
}

/** The quiz's commute styles: [ id => name ] (from quiz.json, via the seed). */
function gtatx_featured_styles() {
	$out = array();
	foreach ( gtatx_featured_seed()['quizStyles'] ?? array() as $s ) {
		$out[ $s['id'] ] = $s['name'];
	}
	return $out;
}

function gtatx_featured_post_id_by_slug( $slug ) {
	$post = get_page_by_path( $slug, OBJECT, 'post' );
	return $post ? $post->ID : 0;
}

/** "New to this?" rows from the starter list: a post by slug or an External resource by address. */
function gtatx_featured_seed_guide_rows() {
	$rows = array();
	foreach ( gtatx_featured_seed()['homeGuides'] ?? array() as $g ) {
		$id = 0;
		if ( ! empty( $g['slug'] ) ) {
			$id = gtatx_featured_post_id_by_slug( $g['slug'] );
		} elseif ( ! empty( $g['url'] ) ) {
			foreach ( get_posts( array( 'post_type' => 'gtatx_resource', 'post_status' => 'publish', 'numberposts' => -1 ) ) as $r ) {
				if ( ! get_post_meta( $r->ID, 'gtatx_program', true ) && gtatx_url_key( get_post_meta( $r->ID, 'gtatx_url', true ) ) === gtatx_url_key( $g['url'] ) ) {
					$id = $r->ID;
					break;
				}
			}
		}
		if ( $id ) {
			$rows[] = array(
				'id'    => $id,
				'title' => (string) ( $g['title'] ?? '' ),
				'body'  => (string) ( $g['body'] ?? '' ),
				'link'  => (string) ( $g['linkLabel'] ?? '' ),
			);
		}
	}
	return $rows;
}

/** Each style's starter posts (by slug in the seed), as post IDs. */
function gtatx_featured_seed_quiz() {
	$out = array();
	foreach ( gtatx_featured_seed()['quizStyles'] ?? array() as $s ) {
		$out[ $s['id'] ] = array_values( array_filter( array_map( 'gtatx_featured_post_id_by_slug', $s['posts'] ?? array() ) ) );
	}
	return $out;
}

/** The first fill: the old per-post boxes where staff ticked them, else the starter list. */
function gtatx_featured_initial() {
	$ticked_guides = get_posts(
		array(
			'post_type'   => array( 'gtatx_resource', 'post' ),
			'post_status' => 'publish',
			'numberposts' => GTATX_FEATURED_GUIDE_ROWS,
			'meta_key'    => 'gtatx_home_guide', // phpcs:ignore WordPress.DB.SlowDBQuery
			'meta_value'  => '1', // phpcs:ignore WordPress.DB.SlowDBQuery
		)
	);
	$order = fn( $p ) => (int) ( get_post_meta( $p->ID, 'gtatx_home_guide_order', true ) ?: 10 );
	usort( $ticked_guides, fn( $a, $b ) => $order( $a ) <=> $order( $b ) ?: strcasecmp( $a->post_title, $b->post_title ) );
	$guides = array_map(
		fn( $p ) => array(
			'id'    => $p->ID,
			'title' => (string) get_post_meta( $p->ID, 'gtatx_home_guide_title', true ),
			'body'  => (string) get_post_meta( $p->ID, 'gtatx_home_guide_body', true ),
			'link'  => (string) get_post_meta( $p->ID, 'gtatx_home_guide_link', true ),
		),
		$ticked_guides
	);

	$ticked_home = get_posts(
		array(
			'post_type'   => array( 'gtatx_resource', 'post', 'tribe_events' ),
			'post_status' => 'publish',
			'numberposts' => 10,
			'meta_key'    => 'gtatx_home_featured', // phpcs:ignore WordPress.DB.SlowDBQuery
			'meta_value'  => '1', // phpcs:ignore WordPress.DB.SlowDBQuery
			'orderby'     => 'modified',
			'order'       => 'DESC',
		)
	);
	$happening = array_slice( wp_list_pluck( array_values( array_filter( $ticked_home, 'gtatx_card_photo' ) ), 'ID' ), 0, GTATX_FEATURED_HAPPENING );

	return array(
		'new_to_this' => $guides ? $guides : gtatx_featured_seed_guide_rows(),
		'happening'   => $happening,
		'quiz'        => gtatx_featured_seed_quiz(),
	);
}

/** The saved picks (filled the first time it is read). */
function gtatx_featured() {
	$saved = get_option( GTATX_FEATURED_OPTION, null );
	if ( ! is_array( $saved ) ) {
		$saved = gtatx_featured_initial();
		update_option( GTATX_FEATURED_OPTION, $saved, false );
	}
	return $saved + array( 'new_to_this' => array(), 'happening' => array(), 'quiz' => array() );
}

/** Published posts of these types, newest first, optionally only ones with a Directory tag. */
function gtatx_featured_choices( $types, $tagged_only = false ) {
	$args = array(
		'post_type'   => $types,
		'post_status' => 'publish',
		'numberposts' => -1,
		'orderby'     => 'date',
		'order'       => 'DESC',
	);
	if ( $tagged_only ) {
		$args['tax_query'] = array( array( 'taxonomy' => GTATX_TAG_TAX, 'operator' => 'EXISTS' ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
	}
	return get_posts( $args );
}

/** Is this a published item the section can show? */
function gtatx_featured_live( $id, $types ) {
	$p = get_post( (int) $id );
	return $p && 'publish' === $p->post_status && in_array( $p->post_type, (array) $types, true ) ? $p : null;
}

/* ---------- What the front end reads ---------- */

/** "New to this?" picks: [ [ WP_Post, row name, line, link text ] ], published ones only. */
function gtatx_featured_guides() {
	$out = array();
	foreach ( gtatx_featured()['new_to_this'] as $row ) {
		$p = gtatx_featured_live( $row['id'] ?? 0, array( 'post', 'gtatx_resource' ) );
		if ( $p ) {
			$out[] = array( $p, (string) ( $row['title'] ?? '' ), (string) ( $row['body'] ?? '' ), (string) ( $row['link'] ?? '' ) );
		}
	}
	return $out;
}

/** "See what's going on" picks with a picture. */
function gtatx_featured_happening() {
	$out = array();
	foreach ( gtatx_featured()['happening'] as $id ) {
		$p = gtatx_featured_live( $id, array( 'post', 'gtatx_resource', 'tribe_events' ) );
		if ( $p && gtatx_card_photo( $p ) ) {
			$out[] = $p;
		}
	}
	return $out;
}

/**
 * Called by [gtatx_quiz]: each style's picked posts, as directory ids ("post-12"), for the tool
 * (window.gtatxTools.featured.quiz). A style with none picked shows the fallback (quizItems).
 */
function gtatx_featured_send_quiz() {
	static $sent = false;
	if ( $sent ) {
		return;
	}
	$sent = true;
	$quiz = array();
	foreach ( gtatx_featured_styles() as $style => $name ) {
		$ids = array();
		foreach ( gtatx_featured()['quiz'][ $style ] ?? array() as $id ) {
			if ( gtatx_featured_live( $id, array( 'post' ) ) ) {
				$ids[] = 'post-' . (int) $id;
			}
		}
		$quiz[ $style ] = $ids;
	}
	$js  = '(window.gtatxTools = window.gtatxTools || {}).featured = ' . wp_json_encode( array( 'quiz' => (object) $quiz ) ) . ';';
	$add = fn() => wp_add_inline_script( GTATX_TOOLS_HANDLE, $js, 'before' );
	if ( wp_script_is( GTATX_TOOLS_HANDLE, 'registered' ) ) {
		$add();
	} else {
		add_action( 'wp_enqueue_scripts', $add, 6 );
	}
}

/* ---------- The admin page ---------- */

function gtatx_featured_admin_menu() {
	add_menu_page( 'Featured Posts', 'Featured Posts', 'edit_others_posts', 'gtatx-featured', 'gtatx_featured_page', 'dashicons-star-filled', 21 );
}
add_action( 'admin_menu', 'gtatx_featured_admin_menu' );

/** A dropdown of posts (grouped by type), "— None —" first. */
function gtatx_featured_select( $name, $selected, $choices, $label ) {
	$types  = array(
		'post'           => 'Blog posts',
		'gtatx_resource' => 'External resources',
		'tribe_events'   => 'Events',
	);
	$groups = array();
	foreach ( $choices as $p ) {
		$groups[ $p->post_type ][] = $p;
	}
	$html = sprintf( '<select name="%1$s" aria-label="%2$s" style="max-width:100%%;width:28rem"><option value="0">— None —</option>', esc_attr( $name ), esc_attr( $label ) );
	foreach ( $groups as $type => $posts ) {
		$html .= sprintf( '<optgroup label="%s">', esc_attr( $types[ $type ] ?? $type ) );
		foreach ( $posts as $p ) {
			$html .= sprintf( '<option value="%1$d"%2$s>%3$s</option>', $p->ID, selected( (int) $selected, $p->ID, false ), esc_html( wp_strip_all_tags( get_the_title( $p ) ) ) );
		}
		$html .= '</optgroup>';
	}
	return $html . '</select>';
}

function gtatx_featured_page() {
	if ( ! current_user_can( 'edit_others_posts' ) ) {
		return;
	}
	$f          = gtatx_featured();
	$guides     = gtatx_featured_choices( array( 'post', 'gtatx_resource' ) );
	$happening  = gtatx_featured_choices( array( 'post', 'gtatx_resource', 'tribe_events' ) );
	$quiz_posts = gtatx_featured_choices( array( 'post' ), true );
	$styles     = gtatx_featured_styles();
	$fallback   = fn( $text ) => '<p class="description"><strong>If this is empty:</strong> ' . $text . '</p>';
	// A picture of where the section shows on the site (from the prototype, so the posts in it are examples).
	$shot = fn( $file, $alt ) => sprintf(
		'<figure style="margin:0.75rem 0 1rem;max-width:40rem"><img src="%s" alt="%s" style="display:block;width:100%%;height:auto;border:1px solid #c3c4c7"><figcaption class="description">Where this shows on the site. The posts in the picture are examples.</figcaption></figure>',
		esc_url( plugin_dir_url( GTATX_TOOLS_FILE ) . 'admin-images/featured-' . $file ),
		esc_attr( $alt )
	);
	?>
	<div class="wrap">
		<h1>Featured Posts</h1>
		<p>Choose which posts show in each hand-picked spot on the site. Anything left as “— None —” fills itself in (see “If this is empty” under each section). Filters on the Resources page still come from each post’s <strong>Directory tags</strong>.</p>
		<?php if ( isset( $_GET['saved'] ) ) : // phpcs:ignore WordPress.Security.NonceVerification ?>
			<div class="notice notice-success is-dismissible"><p>Saved.</p></div>
		<?php endif; ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="gtatx_featured_save">
			<?php wp_nonce_field( 'gtatx_featured_save' ); ?>

			<h2>Home: “New to this? We got you.”</h2>
			<?php echo $shot( 'new-to-this.jpg', 'Home page, “New to this? We got you.”: five rows (CapMetro Bus, Bike, Walk, Scooter, Drive); the open row shows a picture, a line and a guide link.' ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
			<?php echo $fallback( 'the 5 newest blog posts tagged “How-tos / guides”, each named by its own title.' ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
			<?php
			// One table row. $i is the row's key in the form ('__i__' in the template the Add button copies).
			$guide_row = function ( $i, $row ) use ( $guides ) {
				ob_start();
				?>
				<tr>
					<td class="gtatx-row-n"></td>
					<td><?php echo gtatx_featured_select( "gtatx_featured[new_to_this][$i][id]", $row['id'] ?? 0, $guides, 'New to this? row' ); // phpcs:ignore WordPress.Security.EscapeOutput ?></td>
					<td><input type="text" class="regular-text" style="width:10rem" name="gtatx_featured[new_to_this][<?php echo esc_attr( $i ); ?>][title]" value="<?php echo esc_attr( $row['title'] ?? '' ); ?>" placeholder="e.g. Bike (empty = title)"></td>
					<td><textarea rows="2" style="width:100%" name="gtatx_featured[new_to_this][<?php echo esc_attr( $i ); ?>][body]" placeholder="Empty = the excerpt"><?php echo esc_textarea( $row['body'] ?? '' ); ?></textarea></td>
					<td><input type="text" style="width:12rem" name="gtatx_featured[new_to_this][<?php echo esc_attr( $i ); ?>][link]" value="<?php echo esc_attr( $row['link'] ?? '' ); ?>" placeholder="Read the guide"></td>
					<td><button type="button" class="button-link button-link-delete gtatx-row-delete">Delete</button></td>
				</tr>
				<?php
				return ob_get_clean();
			};
			$shown = max( GTATX_FEATURED_GUIDE_START_ROWS, count( $f['new_to_this'] ) );
			?>
			<table class="widefat striped" style="max-width:72rem" id="gtatx-guide-rows">
				<thead><tr><th style="width:3rem">Order</th><th>Post or resource</th><th>Row name</th><th>Line (optional)</th><th>Link text (optional)</th><th style="width:4rem"><span class="screen-reader-text">Delete</span></th></tr></thead>
				<tbody>
				<?php
				for ( $i = 0; $i < $shown; $i++ ) {
					echo $guide_row( $i, $f['new_to_this'][ $i ] ?? array() ); // phpcs:ignore WordPress.Security.EscapeOutput
				}
				?>
				</tbody>
			</table>
			<template id="gtatx-guide-row"><?php echo $guide_row( '__i__', array() ); // phpcs:ignore WordPress.Security.EscapeOutput ?></template>
			<p><button type="button" class="button" id="gtatx-guide-add">Add a row</button></p>
			<script>
			( function () {
				var body = document.querySelector( '#gtatx-guide-rows tbody' );
				var tpl = document.getElementById( 'gtatx-guide-row' );
				var next = body.rows.length;
				// Order numbers and labels follow the rows as they are now.
				function renumber() {
					Array.prototype.forEach.call( body.rows, function ( tr, n ) {
						tr.querySelector( '.gtatx-row-n' ).textContent = n + 1;
						tr.querySelector( 'select' ).setAttribute( 'aria-label', 'New to this? row ' + ( n + 1 ) );
						tr.querySelector( '.gtatx-row-delete' ).setAttribute( 'aria-label', 'Delete row ' + ( n + 1 ) );
					} );
				}
				document.getElementById( 'gtatx-guide-add' ).addEventListener( 'click', function () {
					var html = tpl.innerHTML.replace( /__i__/g, String( next++ ) );
					body.insertAdjacentHTML( 'beforeend', html );
					renumber();
					body.rows[ body.rows.length - 1 ].querySelector( 'select' ).focus();
				} );
				body.addEventListener( 'click', function ( e ) {
					var del = e.target.closest( '.gtatx-row-delete' );
					if ( ! del ) return;
					del.closest( 'tr' ).remove();
					renumber();
					document.getElementById( 'gtatx-guide-add' ).focus();
				} );
				renumber();
			} )();
			</script>

			<h2 style="margin-top:2.5rem">Home: “See what’s going on in Austin.”</h2>
			<?php echo $shot( 'happening.jpg', 'Home page, “See what’s going on in Austin.”: two picture cards on the left (card 1 on top), Explore more on the right.' ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
			<?php echo $fallback( 'the 2 newest blog posts tagged “Happening in Austin” that have a featured image. If no post has that tag, other items tagged “Happening in Austin” (events, External resources) with a picture.' ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
			<p class="description">Each needs a picture (its featured image).</p>
			<?php for ( $i = 0; $i < GTATX_FEATURED_HAPPENING; $i++ ) : ?>
				<p><label><?php echo esc_html( 'Card ' . ( $i + 1 ) ); ?><br>
				<?php echo gtatx_featured_select( "gtatx_featured[happening][$i]", $f['happening'][ $i ] ?? 0, $happening, 'See what’s going on, card ' . ( $i + 1 ) ); // phpcs:ignore WordPress.Security.EscapeOutput ?></label></p>
			<?php endfor; ?>

			<h2 style="margin-top:2.5rem">Commute quiz results</h2>
			<?php echo $shot( 'quiz.jpg', 'A quiz result page, “Your best ways to get around”: three post cards, the first marked Best match.' ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
			<?php echo $fallback( 'the 3 newest blog posts tagged with that style’s “Ways of getting around” tags (e.g. Biking or Bikeshare for the Breeze Chaser). If none have those tags, the 3 newest “How-tos / guides”.' ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
			<p class="description">The first post is shown as the best match. Posts with the “Who are you?” tag that matches the person’s answer (Students, Families / youth, Seniors…) move to the front. Only blog posts with at least one Directory tag can be picked.</p>
			<?php if ( ! $styles ) : ?>
				<p><em>The quiz styles come with the plugin’s starter list, which is missing. Reinstall the plugin.</em></p>
			<?php endif; ?>
			<?php foreach ( $styles as $style => $name ) : ?>
				<fieldset style="margin:1.25rem 0;padding:0.75rem 1rem;border:1px solid #c3c4c7;max-width:32rem">
					<legend style="font-weight:600;padding:0 0.25rem"><?php echo esc_html( $name ); ?></legend>
					<?php for ( $i = 0; $i < GTATX_FEATURED_QUIZ_POSTS; $i++ ) : ?>
						<p style="margin:0.5rem 0"><label><?php echo esc_html( 0 === $i ? 'Best match' : 'Post ' . ( $i + 1 ) ); ?><br>
						<?php echo gtatx_featured_select( "gtatx_featured[quiz][$style][$i]", $f['quiz'][ $style ][ $i ] ?? 0, $quiz_posts, $name . ', post ' . ( $i + 1 ) ); // phpcs:ignore WordPress.Security.EscapeOutput ?></label></p>
					<?php endfor; ?>
				</fieldset>
			<?php endforeach; ?>

			<?php submit_button( 'Save featured posts' ); ?>
		</form>
	</div>
	<?php
}

function gtatx_featured_save() {
	if ( ! current_user_can( 'edit_others_posts' ) ) {
		wp_die( 'Not allowed.' );
	}
	check_admin_referer( 'gtatx_featured_save' );
	$in  = isset( $_POST['gtatx_featured'] ) && is_array( $_POST['gtatx_featured'] ) ? wp_unslash( $_POST['gtatx_featured'] ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
	$ids = fn( $list ) => array_values( array_filter( array_map( 'absint', (array) $list ) ) );

	$guides = array();
	foreach ( (array) ( $in['new_to_this'] ?? array() ) as $row ) {
		$id = absint( $row['id'] ?? 0 );
		if ( $id ) {
			$guides[] = array(
				'id'    => $id,
				'title' => sanitize_text_field( $row['title'] ?? '' ),
				'body'  => sanitize_textarea_field( $row['body'] ?? '' ),
				'link'  => sanitize_text_field( $row['link'] ?? '' ),
			);
		}
	}
	$quiz = array();
	foreach ( array_keys( gtatx_featured_styles() ) as $style ) {
		$quiz[ $style ] = array_slice( array_values( array_unique( $ids( $in['quiz'][ $style ] ?? array() ) ) ), 0, GTATX_FEATURED_QUIZ_POSTS );
	}
	update_option(
		GTATX_FEATURED_OPTION,
		array(
			'new_to_this' => $guides,
			'happening'   => array_slice( array_values( array_unique( $ids( $in['happening'] ?? array() ) ) ), 0, GTATX_FEATURED_HAPPENING ),
			'quiz'        => $quiz,
		),
		false
	);
	wp_safe_redirect( add_query_arg( 'saved', '1', admin_url( 'admin.php?page=gtatx-featured' ) ) );
	exit;
}
add_action( 'admin_post_gtatx_featured_save', 'gtatx_featured_save' );
