import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { DirectoryEntryCard } from '../components/resources/DirectoryEntryCard';
import { DirectoryFilters } from '../components/resources/DirectoryFilters';
import { PageLoading, Pagination } from '../components/ui';
import { Arrow } from '../components/ui/Arrow';
import { PageLink } from '../components/ui/PageLink';
import { getConnectCards, getEvents, getPageContent, getPosts, getResourceList, getResources, getShareImages, getWpDirectory } from '../data';
import { asset } from '../lib/asset';
import { groupTags, matchesQuery, matchesTags, type FilterGroupId } from '../lib/directory';
import { directoryEntries } from '../lib/directoryItems';
import { useContent } from '../lib/useContent';

// Resources (Figma desktop 783:25613, mobile 865:6071): photo hero, then the
// directory. The directory is the owner's resource list (content/resource-list.json,
// imported from her Obsidian folder) plus guides (blog posts), community events and
// community programs. The filters are the list's tag hierarchy as Figma's column:
// Search, "Ways of getting around", "Who are you?" and "Type of info". A parent tag
// (Rolling) also finds anything tagged with its children (Biking, Bikeshare, ...).
// Several ticks in a group = any of them. Filters and the page live in the URL:
//   /resources?q=bike&mode=Rolling|bus&who=Students&type=Article&page=2

/** How far ahead community events are listed. */
const EVENT_DAYS = 120;

/** A |-separated list from the URL, keeping only values that exist. */
function listParam(allowed: readonly string[], raw: string | null): string[] {
  return (raw ?? '').split('|').filter((v) => allowed.includes(v));
}

/** Entries per page: two photo-led cards (Figma), then rows. The list has ~100 entries, so more rows than Figma's two. */
const PAGE_SIZE = 8;
/** How many entries on each page get the big photo-led card before the list rows. */
const FEATURED = 2;

export function Resources() {
  const data = useContent(async () => {
    const now = new Date();
    const [builtIn, copy, posts, cards, resources, occurrences, shareImages, wp] = await Promise.all([
      getResourceList(),
      getPageContent(),
      getPosts(),
      getConnectCards(),
      getResources(),
      getEvents({ from: now, to: new Date(now.getTime() + EVENT_DAYS * 86_400_000) }),
      getShareImages(),
      getWpDirectory(),
    ]);
    // Inside WordPress, after the starter import: the tag tree and entries come from WP admin.
    const list = wp ? { ...builtIn, groups: wp.groups, tagAliases: {}, resources: [], guides: [] } : builtIn;
    // One card per event: its next date.
    const seen = new Set<string>();
    const events = occurrences.filter((o) => !seen.has(o.event.id) && seen.add(o.event.id));
    return { list, copy: copy.resources, posts, cards, resources, events, shareImages, wp };
  });
  const [params, setParams] = useSearchParams();
  const directoryRef = useRef<HTMLElement>(null);
  const { hash } = useLocation();

  // /resources?type=HappeninginAustin#directory (Community's "Explore Austin"): jump to the directory.
  useEffect(() => {
    if (data && hash === '#directory') directoryRef.current?.scrollIntoView();
  }, [data, hash]);

  const mode = listParam(data ? groupTags(data.list, 'mode') : [], params.get('mode'));
  const who = listParam(data ? groupTags(data.list, 'who') : [], params.get('who'));
  const type = listParam(data ? groupTags(data.list, 'type') : [], params.get('type'));
  const q = params.get('q') ?? '';

  function setFilter(key: FilterGroupId | 'q' | 'page', value: string | undefined) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (value) p.set(key, value);
        else p.delete(key);
        // A new filter starts over at page 1.
        if (key !== 'page') p.delete('page');
        return p;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  function toggle(key: FilterGroupId, value: string) {
    const now = params.get(key)?.split('|').filter(Boolean) ?? [];
    const next = now.includes(value) ? now.filter((v) => v !== value) : [...now, value];
    setFilter(key, next.join('|') || undefined);
  }

  const modeKey = mode.join('|');
  const whoKey = who.join('|');
  const typeKey = type.join('|');
  // Every card: blog posts newest first, then resources and programs A-Z, then events: lib/directoryItems.ts.
  const items = useMemo(() => (data ? directoryEntries(data) : []), [data]);

  const results = useMemo(() => {
    if (!data) return [];
    const f = { mode: modeKey ? modeKey.split('|') : [], who: whoKey ? whoKey.split('|') : [], type: typeKey ? typeKey.split('|') : [] };
    return items.filter((i) => matchesTags(data.list, i.tags, f) && matchesQuery(q, i.title, i.description, ...i.tagLabels));
  }, [data, items, modeKey, whoKey, typeKey, q]);

  // Page buttons: once the new page has rendered, put the directory's top (the end of the quiz
  // photo) right under the nav, every time (Joy, 2026-12-01). Scrolling before the render
  // aimed at the old page's layout and landed in different places.
  const scrollToDirectory = useRef(false);
  const pageParam = params.get('page');
  useEffect(() => {
    if (!scrollToDirectory.current) return;
    scrollToDirectory.current = false;
    // Phones: land on the filter boxes, just under Search. Desktop: the directory's top.
    const target = window.matchMedia('(min-width: 1024px)').matches
      ? directoryRef.current
      : document.getElementById('directory-filters');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [pageParam]);

  if (!data) return <PageLoading />;
  const { copy } = data;
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(params.get('page')) || 1));
  const onPage = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  // The two large cards are picture-led, so entries with a picture go there first.
  const withPhoto = onPage.filter((e) => !!e.photo).slice(0, FEATURED);
  const shown = [...withPhoto, ...onPage.filter((e) => !withPhoto.includes(e))];

  // What's applied, shown above the results (Joy 2026-11-19): "Showing 12 results for “bike”" and a
  // square chip per selected filter, each one removes itself.
  const tagLabel = new Map(
    data.list.groups.flatMap((g) => g.tags.flatMap((t) => [[t.tag, t.label] as const, ...(t.children ?? []).map((c) => [c.tag, c.label] as const)])),
  );
  const chips = (['mode', 'who', 'type'] as const).flatMap((key) =>
    ({ mode, who, type })[key].map((value) => ({ key, value, label: tagLabel.get(value) ?? value })),
  );
  const filtering = !!q || chips.length > 0;
  const count = (t: string) => (results.length === 1 ? t.replace('results', 'result') : t).replace('{count}', String(results.length));
  const showing = q ? count(copy.showingFor).replace('{query}', q) : count(copy.showing);
  function clearChips() {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        ['mode', 'who', 'type', 'page'].forEach((k) => p.delete(k));
        return p;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  return (
    <>
      {/* Learn and commute */}
      <section className="relative flex flex-col justify-center overflow-hidden px-article py-9 lg:min-h-[406px] lg:py-16">
        <img
          src={asset('/images/resources/commuter.jpg')}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[rgb(0_0_0/0.75)]" />
        <div className="relative flex flex-col items-start gap-3 lg:gap-4">
          <h1 className="m-0 text-fluid font-semibold leading-[1.15] tracking-[-0.01em] text-white [--d:45] [--m:24] lg:leading-[1.05]">
            {copy.hero.title}
          </h1>
          <p className="m-0 hidden max-w-[640px] text-[16px] leading-[1.5] text-white lg:block lg:leading-[24px] lg:tracking-[0.01em]">{copy.hero.intro}</p>
          <PageLink
            to={copy.hero.button.to}
            className="flex min-h-[44px] items-center gap-2 bg-leaf px-4 lg:min-h-[56px] text-[14px] font-semibold lg:bg-bg leading-[20px] tracking-[0.01em] text-ink btn-slant lg:gap-8 lg:px-5"
          >
            {copy.hero.button.label}
            <Arrow className="size-3" />
          </PageLink>
        </div>
      </section>

      {/* Directory */}
      <section ref={directoryRef} id="directory" aria-labelledby="directory-title" className="scroll-mt-[56px] lg:scroll-mt-[72px] px-article py-10 lg:py-14">
        <div className="flex flex-col gap-6 lg:gap-8">
          <h2
            id="directory-title"
            className="m-0 text-fluid font-semibold leading-[1.15] tracking-[-0.01em] text-ink [--d:36] [--m:28] lg:leading-[1.05]"
          >
            {copy.title}
          </h2>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-12">
            <DirectoryFilters
              query={q}
              onQuery={(v) => setFilter('q', v || undefined)}
              searchLabel={copy.searchLabel}
              onToggle={(key, value) => toggle(key as FilterGroupId, value)}
              groups={data.list.groups.map((g) => ({
                key: g.id,
                label: g.label,
                options: g.tags.flatMap((t) => [
                  { value: t.tag, label: t.label },
                  ...(t.children ?? []).map((c) => ({ value: c.tag, label: c.label, indent: true })),
                ]),
                selected: { mode, who, type }[g.id],
              }))}
            />

            <div className="flex min-w-0 flex-1 flex-col gap-6 lg:gap-8" aria-live="polite">
              {filtering && (
                <div className="flex flex-col gap-3">
                  <p className="m-0 text-[16px] leading-[24px] tracking-[0.01em] text-ink">{showing}</p>
                  {chips.length > 0 && (
                    <ul className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
                      {chips.map((c) => (
                        <li key={`${c.key}-${c.value}`}>
                          {/* Square, not rounded (Joy 2026-11-19). */}
                          <button
                            type="button"
                            onClick={() => toggle(c.key, c.value)}
                            aria-label={copy.removeFilter.replace('{label}', c.label)}
                            className="flex min-h-[36px] items-center gap-2 border border-ink bg-bg px-3 text-[14px] leading-[20px] tracking-[0.01em] text-ink transition-colors duration-hover hover:bg-sky"
                          >
                            {c.label}
                            <span aria-hidden="true" className="text-[16px] leading-none">
                              ×
                            </span>
                          </button>
                        </li>
                      ))}
                      <li>
                        <button type="button" onClick={clearChips} className="min-h-[36px] px-1 text-[14px] leading-[20px] text-ink">
                          <span className="u-draw">{copy.clearFilters}</span>
                        </button>
                      </li>
                    </ul>
                  )}
                </div>
              )}
              {results.length === 0 ? (
                <p className="m-0 border-y border-line py-12 text-[16px] text-ink-muted">
                  {copy.noResults}{' '}
                  <button
                    type="button"
                    onClick={() => setParams({}, { replace: true, preventScrollReset: true })}
                    className="text-link underline underline-offset-4"
                  >
                    {copy.clearFilters}
                  </button>
                </p>
              ) : (
                <>
                  {/* Phones (865:6071): every entry is a row. From sm: the first two are big photo cards. */}
                  <div className="hidden gap-6 sm:grid sm:grid-cols-2 lg:gap-8">
                    {shown.slice(0, FEATURED).map((e) => (
                      <DirectoryEntryCard key={e.id} item={e} featured />
                    ))}
                  </div>
                  <ul className="m-0 list-none p-0 sm:border-b sm:border-line">
                    {shown.map((e, i) => (
                      <li key={e.id} className={i < FEATURED ? 'sm:hidden' : undefined}>
                        <DirectoryEntryCard item={e} />
                      </li>
                    ))}
                  </ul>
                  <Pagination
                    label="Resources pages"
                    page={page}
                    pages={pages}
                    onChange={(n) => {
                      scrollToDirectory.current = true;
                      setFilter('page', n > 1 ? String(n) : undefined);
                    }}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
