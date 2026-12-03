/*
 * GetThereATX motion for the Elementor pages: adds the small decorative pieces css/motion.css
 * animates, which Elementor widgets can't hold themselves. Nothing here changes what a link
 * does or says; without this script the pages work the same, just without the hovers.
 * Loaded on every front-end page by includes/motion.php.
 */
( function () {
	'use strict';
	document.documentElement.classList.add( 'gtatx-js' );

	function span( cls ) {
		var s = document.createElement( 'span' );
		s.className = cls;
		s.setAttribute( 'aria-hidden', 'true' );
		return s;
	}

	function run() {
		// Slant wash: a layer behind the content of each button, and of the header menu items.
		document.querySelectorAll( '.gtatx-slant, .gtatx-nav .elementor-nav-menu--main .elementor-item' ).forEach( function ( el ) {
			if ( el.querySelector( ':scope > .gtatx-wash' ) ) return;
			el.insertBefore( span( 'gtatx-wash' ), el.firstChild );
		} );

		// Exit-and-return arrows: the arrow picture, plus a copy waiting at the bottom left.
		document.querySelectorAll( '.gtatx-arrow-x img' ).forEach( function ( img ) {
			if ( img.parentElement.classList.contains( 'gtatx-ax' ) ) return;
			var box = span( 'gtatx-ax' );
			img.parentNode.insertBefore( box, img );
			box.appendChild( img );
			var copy = img.cloneNode();
			copy.removeAttribute( 'srcset' );
			copy.alt = '';
			box.appendChild( copy );
		} );

		// Deck fan: three sheets behind the card (outside it: the card clips its own edges).
		document.querySelectorAll( '.gtatx-fan' ).forEach( function ( card ) {
			if ( card.parentElement.classList.contains( 'gtatx-fan-deck' ) ) return;
			var deck = document.createElement( 'div' );
			deck.className = 'gtatx-fan-deck';
			card.parentNode.insertBefore( deck, card );
			[ 1, 2, 3 ].forEach( function ( n ) {
				deck.appendChild( span( 'gtatx-fan-sheet gtatx-fan-sheet--' + n ) );
			} );
			deck.appendChild( card );
		} );

		// Scoot forward: the mascot rides in a wrapper with three speed lines behind it.
		document.querySelectorAll( '.gtatx-scoot-art img' ).forEach( function ( img ) {
			if ( img.closest( '.gtatx-scoot-wrap' ) ) return;
			var left = img.closest( '.gtatx-scoot-art' ).classList.contains( 'gtatx-scoot-art--left' );
			var wrap = span( 'gtatx-scoot-wrap' + ( left ? ' gtatx-scoot--left' : '' ) );
			wrap.removeAttribute( 'aria-hidden' );
			var mascot = span( 'gtatx-scoot-mascot' );
			mascot.removeAttribute( 'aria-hidden' );
			var lines = span( 'gtatx-scoot-lines' );
			lines.innerHTML = '<i></i><i></i><i></i>';
			var lift = span( 'gtatx-scoot-lift' );
			lift.removeAttribute( 'aria-hidden' );
			img.parentNode.insertBefore( wrap, img );
			wrap.appendChild( mascot );
			mascot.appendChild( lines );
			mascot.appendChild( lift );
			lift.appendChild( img );
		} );

		// "New to this?": one row open at a time; rows ease open and shut (css/motion.css).
		document.querySelectorAll( '.gtatx-guides' ).forEach( function ( list ) {
			if ( list.dataset.gtatxReady ) return;
			list.dataset.gtatxReady = '1';
			list.querySelectorAll( '.gtatx-guides-row' ).forEach( function ( row ) {
				var button = row.querySelector( '.gtatx-guides-toggle' );
				var panel = row.querySelector( '.gtatx-guides-body-wrap' );
				button.addEventListener( 'click', function () {
					var open = row.hasAttribute( 'data-open' );
					list.querySelectorAll( '.gtatx-guides-row[data-open]' ).forEach( function ( r ) {
						r.removeAttribute( 'data-open' );
						r.querySelector( '.gtatx-guides-toggle' ).setAttribute( 'aria-expanded', 'false' );
						r.querySelector( '.gtatx-guides-body-wrap' ).inert = true;
					} );
					if ( ! open ) {
						row.setAttribute( 'data-open', '' );
						button.setAttribute( 'aria-expanded', 'true' );
						panel.inert = false;
					}
				} );
				panel.inert = ! row.hasAttribute( 'data-open' );
			} );
		} );
	}

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', run );
	} else {
		run();
	}
	// Elementor Pro's Loop Grid and popups can add content later.
	window.addEventListener( 'elementor/frontend/init', function () {
		setTimeout( run, 0 );
	} );
} )();
