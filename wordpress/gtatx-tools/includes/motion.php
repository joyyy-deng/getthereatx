<?php
/**
 * Motion on the Elementor pages (Home, Community, header, footer) and the Home hero pieces.
 *
 * - css/motion.css + js/motion.js on every front-end page: the prototype's Motion Lab hovers,
 *   keyed on CSS classes the [WKRM] templates carry (gtatx-slant, gtatx-udraw, gtatx-arrow-x,
 *   gtatx-fan, gtatx-scoot, gtatx-peek, gtatx-card-sky, gtatx-nav).
 * - [gtatx_hero_art alt="…"]: the Home picture in layers (sky, skyline, sun, road, bus) so the
 *   bus can bump along, the lane lines rush and the skyline drift (prototype CapitolIllustration).
 * - [gtatx_trip_form title="…" button="…"]: the Home "Plan a trip" card with the real From / To
 *   fields (the prototype's HeroTripForm, drawn by the plugin's React bundle). Its button opens
 *   the Plan your trip page with the two places filled in.
 *
 * @package gtatx-tools
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** The motion files, versioned by their own dates so a re-upload never serves an old copy. */
function gtatx_motion_assets() {
	$dir = plugin_dir_path( GTATX_TOOLS_FILE );
	$url = plugin_dir_url( GTATX_TOOLS_FILE );
	wp_enqueue_style( 'gtatx-motion', $url . 'css/motion.css', array(), GTATX_TOOLS_VERSION . '-' . filemtime( $dir . 'css/motion.css' ) );
	wp_enqueue_script( 'gtatx-motion', $url . 'js/motion.js', array(), GTATX_TOOLS_VERSION . '-' . filemtime( $dir . 'js/motion.js' ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
}
add_action( 'wp_enqueue_scripts', 'gtatx_motion_assets', 30 );

/** [gtatx_hero_art alt="…"] */
function gtatx_hero_art_shortcode( $atts ) {
	$atts = shortcode_atts( array( 'alt' => '' ), $atts, 'gtatx_hero_art' );
	$img  = plugin_dir_url( GTATX_TOOLS_FILE ) . 'assets/images/home/';
	$layer = function ( $file, $cls ) use ( $img ) {
		return sprintf( '<img class="%s" src="%s" alt="" decoding="async">', esc_attr( $cls ), esc_url( $img . $file ) );
	};
	return sprintf(
		'<div class="gtatx-hero-art" role="img" aria-label="%s">%s%s%s<div class="gtatx-hero-road" aria-hidden="true"><i></i><i></i></div>%s</div>',
		esc_attr( $atts['alt'] ),
		$layer( 'hero-sky.webp', 'gtatx-hero-sky' ),
		$layer( 'hero-skyline.svg', 'gtatx-hero-skyline' ),
		$layer( 'hero-sun.svg', 'gtatx-hero-sun' ),
		$layer( 'hero-bus.svg', 'gtatx-hero-bus' )
	);
}
add_shortcode( 'gtatx_hero_art', 'gtatx_hero_art_shortcode' );

/** [gtatx_trip_form title="Plan a trip" button="Plan your trip"] */
function gtatx_trip_form_shortcode( $atts ) {
	$atts = shortcode_atts( array( 'title' => 'Plan a trip', 'button' => 'Plan your trip' ), $atts, 'gtatx_trip_form' );
	return gtatx_tools_mount(
		'tripform',
		array(
			'data-gtatx-width' => 'content',
			'data-title'       => $atts['title'],
			'data-button'      => $atts['button'],
		)
	);
}
add_shortcode( 'gtatx_trip_form', 'gtatx_trip_form_shortcode' );

/**
 * The site's angled arrow (prototype Arrow.tsx, Joy's Semibold set) as inline SVG, drawn twice in a
 * clipped box so hovering its link plays "Exit and return" (css/motion.css .gtatx-ax).
 *
 * @param int $size Width and height in px.
 */
function gtatx_arrow_html( $size = 16 ) {
	$svg = '<svg viewBox="0 0 179.89 179.89" width="100%" height="100%" fill="none" focusable="false"><g stroke="currentColor" stroke-width="30.03" stroke-linecap="square" stroke-miterlimit="7.2"><line x1="21.23" y1="158.66" x2="153.86" y2="26.03"/><polyline points="37.02 15.01 164.88 15.01 164.88 142.87"/></g></svg>';
	return sprintf( '<span class="gtatx-ax" aria-hidden="true" style="width:%1$dpx;height:%1$dpx">%2$s%2$s</span>', (int) $size, $svg );
}

/* ---------- Community: "Trade a little screen time for outside time." (React EventsSection.tsx) ---------- */

/** Upcoming events, soonest first, one entry per event (The Events Calendar). */
function gtatx_upcoming_events( $count ) {
	if ( ! function_exists( 'tribe_get_start_date' ) ) {
		return array();
	}
	return get_posts(
		array(
			'post_type'   => 'tribe_events',
			'post_status' => 'publish',
			'numberposts' => $count,
			'meta_key'    => '_EventStartDate', // phpcs:ignore WordPress.DB.SlowDBQuery
			'orderby'     => 'meta_value',
			'order'       => 'ASC',
			'meta_query'  => array( array( 'key' => '_EventEndDate', 'value' => current_time( 'mysql' ), 'compare' => '>=', 'type' => 'DATETIME' ) ), // phpcs:ignore WordPress.DB.SlowDBQuery
		)
	);
}

/** The featured event: the next one with a picture. */
function gtatx_featured_event() {
	foreach ( gtatx_upcoming_events( 20 ) as $e ) {
		if ( has_post_thumbnail( $e ) ) {
			return $e;
		}
	}
	return null;
}

/** "Sat, Nov 8 · 10:00 AM–2:00 PM" (prototype nextText). */
function gtatx_event_when( $e ) {
	$time = tribe_event_is_all_day( $e->ID ) ? '' : tribe_get_start_date( $e->ID, false, 'g:i A' ) . '–' . tribe_get_end_date( $e->ID, false, 'g:i A' );
	return trim( tribe_get_start_date( $e->ID, false, 'D, M j' ) . ( $time ? ' · ' . $time : '' ) );
}

function gtatx_event_blurb( $e ) {
	return html_entity_decode( wp_strip_all_tags( get_the_excerpt( $e ) ), ENT_QUOTES, 'UTF-8' );
}

/**
 * [gtatx_event_featured label="RSVP"]: tablets and desktop only. The featured event's photo beside its
 * title, date, text and a white RSVP button with the green slant wash.
 */
function gtatx_event_featured_shortcode( $atts ) {
	$atts = shortcode_atts( array( 'label' => 'RSVP' ), $atts, 'gtatx_event_featured' );
	$e    = gtatx_featured_event();
	if ( ! $e ) {
		return '';
	}
	gtatx_events_style();
	$title = wp_strip_all_tags( get_the_title( $e ) );
	return sprintf(
		'<article class="gtatx-event-featured"><div class="gtatx-event-featured-photo">%1$s</div><div class="gtatx-event-featured-text"><h3>%2$s</h3><p class="gtatx-event-featured-when">%3$s</p><p class="gtatx-event-featured-blurb">%4$s</p><a class="gtatx-slant gtatx-event-rsvp" href="%5$s" aria-label="%6$s">%7$s %8$s</a></div></article>',
		get_the_post_thumbnail( $e, 'large', array( 'loading' => 'lazy', 'decoding' => 'async' ) ),
		esc_html( $title ),
		esc_html( gtatx_event_when( $e ) ),
		esc_html( gtatx_event_blurb( $e ) ),
		esc_url( get_permalink( $e ) ),
		esc_attr( $atts['label'] . ': ' . $title ),
		esc_html( $atts['label'] ),
		gtatx_arrow_html( 12 )
	);
}
add_shortcode( 'gtatx_event_featured', 'gtatx_event_featured_shortcode' );

/**
 * [gtatx_event_list count="5"]: the date list (NOV / 08 / SUN, then title, time and blurb, and an arrow).
 * Phones list the featured event too; tablets and desktop skip it (it has its own card above).
 */
function gtatx_event_list_shortcode( $atts ) {
	$atts   = shortcode_atts( array( 'count' => 5, 'empty' => 'No upcoming events right now.' ), $atts, 'gtatx_event_list' );
	$events = gtatx_upcoming_events( max( 1, min( 12, (int) $atts['count'] ) ) );
	gtatx_events_style();
	if ( ! $events ) {
		return '<p class="gtatx-event-list-empty">' . esc_html( $atts['empty'] ) . '</p>';
	}
	$featured = gtatx_featured_event();
	$out      = '';
	foreach ( $events as $e ) {
		$out .= sprintf(
			'<li%1$s><a class="gtatx-event-row" href="%2$s"><span class="gtatx-event-rail" aria-hidden="true"><span>%3$s</span><span class="gtatx-event-day">%4$s</span><span class="gtatx-event-wd">%5$s</span></span><span class="gtatx-event-text"><span class="gtatx-event-title"><span class="gtatx-u">%6$s</span></span><span class="gtatx-event-time">%7$s</span><span class="gtatx-event-blurb">%8$s</span></span><span class="gtatx-event-arrow">%9$s</span></a></li>',
			$featured && $featured->ID === $e->ID ? ' class="gtatx-event-is-featured"' : '',
			esc_url( get_permalink( $e ) ),
			esc_html( strtoupper( tribe_get_start_date( $e->ID, false, 'M' ) ) ),
			esc_html( tribe_get_start_date( $e->ID, false, 'd' ) ),
			esc_html( strtoupper( tribe_get_start_date( $e->ID, false, 'D' ) ) ),
			esc_html( wp_strip_all_tags( get_the_title( $e ) ) ),
			esc_html( gtatx_event_when( $e ) ),
			esc_html( gtatx_event_blurb( $e ) ),
			gtatx_arrow_html( 16 )
		);
	}
	return '<ul class="gtatx-event-list">' . $out . '</ul>';
}

/** Sizes and colors from EventsSection.tsx. */
function gtatx_events_style() {
	static $done = false;
	if ( $done ) {
		return;
	}
	$done = true;
	wp_register_style( 'gtatx-events', false, array(), GTATX_TOOLS_VERSION );
	wp_enqueue_style( 'gtatx-events' );
	wp_add_inline_style(
		'gtatx-events',
		'.gtatx-event-featured{display:flex;align-items:stretch}'
		. '.gtatx-event-featured-photo{flex:1 1 0;min-width:0;min-height:236px;background:#d9e8f4}'
		. '.gtatx-event-featured-photo img{display:block;width:100%;height:100%;max-width:100%;object-fit:cover;margin:0}'
		. '.gtatx-event-featured-text{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:18px;padding:36px}'
		. '.gtatx-event-featured h3{margin:0;font-size:22px;font-weight:400;line-height:28px;color:#111}'
		. '.gtatx-event-featured-when{margin:0;font-size:14px;line-height:20px;letter-spacing:.01em;color:#111}'
		. '.gtatx-event-featured-blurb{margin:0;font-size:16px;line-height:24px;letter-spacing:.01em;color:#52525b}'
		. '.gtatx-event-rsvp{display:flex;align-items:center;gap:12px;min-height:44px;padding:0 20px;border:2px solid #111;background:#fff;color:#111!important;font-size:14px;font-weight:600;line-height:20px;letter-spacing:.01em;text-decoration:none!important}'
		. '.gtatx-event-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:13px}'
		. '.gtatx-event-list li{margin:0}'
		. '.gtatx-event-row{display:flex;align-items:flex-start;gap:24px;padding:22px 0;border-top:1px solid #f4f4f5;color:#111!important;text-decoration:none!important}'
		. '.gtatx-event-rail{display:flex;flex-direction:column;gap:3px;width:64px;flex:none;font-size:12px;font-weight:600;line-height:16px;letter-spacing:.01em}'
		. '.gtatx-event-day{font-size:45px;line-height:1.05;letter-spacing:-.01em}'
		. '.gtatx-event-wd{color:#52525b}'
		. '.gtatx-event-text{display:flex;flex-direction:column;gap:7px;flex:1;min-width:0}'
		. '.gtatx-event-title{font-size:22px;line-height:28px}'
		. '.gtatx-event-time{font-size:14px;line-height:20px;letter-spacing:.01em}'
		. '.gtatx-event-blurb{font-size:16px;line-height:24px;letter-spacing:.01em;color:#52525b}'
		. '.gtatx-event-arrow{display:flex;align-items:center;min-height:44px;color:#3a3a3a}'
		. '.gtatx-event-list-empty{margin:0;padding:24px 0;border-top:1px solid #dcdcdc;font-size:16px;color:#52525b}'
		. '@media (min-width:768px){.gtatx-event-is-featured{display:none}}'
		. '@media (max-width:767px){.gtatx-event-featured{display:none}.gtatx-event-list{gap:0}.gtatx-event-day{font-size:44px}}'
		. '@media (min-width:1025px){.gtatx-event-featured-text{padding:36px}}@media (max-width:1024px){.gtatx-event-featured-text{padding:24px}}'
	);
}
add_shortcode( 'gtatx_event_list', 'gtatx_event_list_shortcode' );
