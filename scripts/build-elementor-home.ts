// npm run build:elementor [-- --images=https://…/images]
// Builds wordpress/elementor/home.json: the Home page as an Elementor page
// template (Templates → Saved Templates → Import Templates), made only of
// containers and native widgets (Heading, Text Editor, Image, Nested Accordion)
// so staff can edit every word and image in Elementor.
//
// Layout, sizes and wording follow src/pages/Home.tsx (Figma "home v1" desktop
// 775:3242, phone 865:5590): masthead + trip card, "New to this?" guides,
// "See what's going on", "Get there together". Wording, links and colors come
// from the same content files as the site (pages.json, theme.json,
// connect-cards.json, posts.json, resources.json); run this again after a
// design or copy change and re-import.
//
// Images: Elementor's importer downloads each image from its URL into the
// site's Media Library, so --images must be a web address the WordPress site
// can reach (default: this repo's raw GitHub folder, online after a push). The
// images used are copied to wordpress/elementor/images/.
//
// The phone layout is part of the file: every container has tablet and phone
// values (see elementor-kit.ts for the rules, scripts/check-elementor.ts checks them).

import { load } from './content';
import {
  FULL_WIDTH, IMAGES, widget, band, box, box_, c, dir, gap, heading, hide, justify, align, lines, pad, sectionTitle, selfW, ty, together, mascotCard, usedImages, wd, writeTemplate, type Settings, type TogetherCopy,
} from './elementor-kit';

interface HomeCopy {
  hero: { title: string[]; planTitle: string; button: string; illustrationAlt: string };
  guides: { title: string[]; seeAll: { title: string[]; to: string } };
  discover: { title: string; explore: { title: string[]; to: string } };
  together: { title: string; button: { label: string; to: string } };
}
const pages = load('pages') as { home: HomeCopy; community: { together: { cardBodies: Record<string, string> } } };
const home = pages.home;

// ---------- 1. Masthead (Home.tsx: first <section>) ----------
// Desktop: headline + trip card on the left, the 451px picture on the right, bottoms
// aligned. Phones and tablets: headline beside a small picture, the trip card under them.
// The picture is the plugin's [gtatx_hero_art] (sky, skyline, sun, road and bus in layers, so the bus
// bumps along, the lane lines rush and the skyline drifts, as on the prototype). The trip card is the
// plugin's [gtatx_trip_form]: the prototype's real From / To fields and round button; staff can change
// its title and button words in the shortcode.
const attr = (v: string) => v.replace(/"/g, '&quot;');
const illustration = (settings: Settings) =>
  box_(settings, [widget('shortcode', { shortcode: `[gtatx_hero_art alt="${attr(home.hero.illustrationAlt)}"]` })]);

// Shorter than Figma so "New to this?" shows on the first screen (Home.tsx, Joy 2026-11-17).
const masthead = band(
  {
    ...pad(box(40, 48), box(24, 48), box(24, 24)),
    // The trip card's phone / desktop layout follows this full-width band (plugin css/motion.css).
    css_classes: 'gtatx-cq',
    border_border: 'solid',
    border_width: box(0, 0, 1, 0),
    border_color: c('color-ink'),
  },
  [
    box_({ ...dir('row', 'column', 'column'), ...gap(40, 24, 24), ...align('flex-end', 'stretch', 'stretch') }, [
      box_({ ...wd('60%', '100%', '100%'), ...gap(32) }, [
        box_({ ...dir('row'), ...gap(4), ...align('flex-start', 'flex-end', 'flex-end'), ...justify('space-between') }, [
          // "Austin," then "your way." on its own line, on every screen (Home.tsx).
          heading(home.hero.title.join(' ').split(/(?<=,)\s+/).join('<br>'), 'h1', c('color-ink'), ty(80, 45, '600', { lh: 0.9, ls: -0.01 }), { ...selfW('400px', '59%', '59%'), _css_classes: 'gtatx-nowrap' }),
          // Phones and tablets: 138px picture beside the headline.
          illustration({ ...wd('138px', '138px', '40%'), ...hide('desktop') }),
        ]),
        widget('shortcode', { shortcode: `[gtatx_trip_form title="${attr(home.hero.planTitle)}" button="${attr(home.hero.button)}"]` }),
      ]),
      // Desktop: the 451px picture (38% of the 1184 column) on the right.
      illustration({ ...wd('38%', '100%', '100%'), ...hide('tablet', 'mobile') }),
    ]),
  ],
);

// ---------- 2. New to this? (Home.tsx: second <section>) ----------
// Desktop: title + 400px card on the left, accordion on the right, 40 apart.
// Phones and tablets: title, accordion, then the card.
// The rows are the plugin's [gtatx_new_to_this] shortcode: the rows picked in WP admin → Featured Posts
// (the starter import fills in the prototype's five), else the 5 newest How-tos / guides posts.
const accordion = widget('shortcode', { shortcode: '[gtatx_new_to_this]' });

const seeAll = (extra: Settings) =>
  mascotCard({ title: home.guides.seeAll.title, to: home.guides.seeAll.to, tone: 'leaf', art: 'art-guides-kangaroo.png', layout: 'stacked', hover: 'fan', extra });

// Desktop: the left column is as tall as the accordion, title at the top and the card at the bottom,
// so opening a row moves the card down with it (Joy, 2026-12-01).
const guides = band({ ...pad(box(40, 48, 64, 48), box(32, 48, 40, 48), box(32, 24, 40, 24)), ...dir('row', 'column', 'column'), ...gap(40, 24, 24), ...align('stretch', 'stretch', 'stretch') }, [
  box_({ ...wd('34%', '100%', '100%'), ...gap(24), ...justify('space-between') }, [
    sectionTitle(lines(home.guides.title), c('color-ink')),
    seeAll(hide('tablet', 'mobile')),
  ]),
  box_({ ...wd('66%', '100%', '100%'), border_border: 'solid', border_width: box(0, 0, 1, 0), border_color: c('color-rule') }, [accordion]),
  seeAll(hide('desktop')),
]);

// ---------- 3. See what's going on (Home.tsx: third <section>) ----------
// The photo cards are the plugin's [gtatx_happening] shortcode: the two picked in WP admin → Featured Posts,
// else the newest posts tagged Happening in Austin with a picture (else other such items).
const happening = widget('shortcode', { shortcode: '[gtatx_happening count="2"]' });

const discover = band(
  {
    ...gap(40, 24, 24),
    ...pad(box(64, 48), box(40, 48), box(40, 24)),
    border_border: 'solid',
    border_width: box(1, 0, 1, 0),
    border_color: c('color-ink'),
  },
  [
    sectionTitle(home.discover.title, c('color-ink')),
    box_({ ...dir('row', 'column', 'column'), ...gap(40, 24, 24), ...align('stretch') }, [
      box_({ ...wd('59%', '100%', '100%'), ...gap(32, 24, 24) }, [happening]),
      mascotCard({ title: home.discover.explore.title, to: home.discover.explore.to, tone: 'sky', art: 'art-austin-dog.png', layout: 'side', hover: 'scoot', extra: wd('41%', '100%', '100%') }),
    ]),
  ],
);

// ---------- 4. Get there together ----------
const togetherCopy: TogetherCopy = { ...home.together, cardBodies: pages.community.together.cardBodies };

// ---------- write ----------
const content = [masthead, guides, discover, together(togetherCopy, 'home')];
writeTemplate('home.json', '[WKRM] Sample Home', 'page', content, FULL_WIDTH);
console.log(`${usedImages().length} images in wordpress/elementor/images/ (served from ${IMAGES})`);
