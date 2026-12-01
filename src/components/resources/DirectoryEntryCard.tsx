import { asset } from '../../lib/asset';
import { cx } from '../../lib/cx';
import type { DirectoryItem } from '../../lib/directoryItems';
import { track } from '../../lib/track';
import { Arrow } from '../ui/Arrow';
import { PageLink } from '../ui/PageLink';

// One card in the Resources directory (a list resource, guide, event or program, see
// lib/directoryItems.ts), in the Figma "Community card" (featured) /
// "Community directory entry" (row) layouts from 787:5267.

/** The saved picture of the site (or the guide's/event's photo), else a plain sky panel. Never a mascot. */
function Art({ photo, className }: { photo?: string; className: string }) {
  if (photo) {
    return <img src={asset(photo)} alt="" loading="lazy" decoding="async" className={cx('block shrink-0 bg-sky object-cover', className)} />;
  }
  return <span aria-hidden="true" className={cx('block shrink-0 bg-sky', className)} />;
}

const eyebrow = 'text-[12px] uppercase leading-[15px] tracking-[1.4px] text-charcoal';
// The action link stretches over its whole card (after:inset-0), so a click anywhere on the card follows it.
const actionClass =
  "inline-flex items-center gap-2 self-start text-[14px] font-semibold leading-[20px] tracking-[0.01em] text-charcoal outline-none after:absolute after:inset-0 after:content-['']";
/** The whole card lights up on hover or keyboard focus (Joy, 2026-11-17). */
const cardHover = 'group relative cursor-pointer transition-colors duration-hover hover:bg-sky has-[:focus-visible]:bg-sky has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus';

/** Rows on phones (Figma 1067:2818): a blue underlined link, 14/20 regular. */
const rowActionClass =
  'max-sm:font-normal max-sm:text-link max-sm:underline max-sm:underline-offset-2 max-sm:[&_.u-draw]:bg-none';

/** "Visit website" hands off to another site; "Read the guide" stays here. Both use Figma's ↗. */
function Action({ item, row }: { item: DirectoryItem; row?: boolean }) {
  const a = item.action;
  if (!a) return null;
  const cls = cx(actionClass, row && rowActionClass);
  if (a.kind === 'in') {
    return (
      <PageLink to={a.to} className={cls}>
        <span className="u-draw">{a.label}</span>
        <Arrow className="size-3" />
      </PageLink>
    );
  }
  return (
    <a
      href={a.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${a.label}: ${item.title}, opens in a new tab`}
      onClick={() => track('handoff', { resourceId: a.trackId, from: 'resources', href: a.href })}
      className={cls}
    >
      <span className="u-draw">{a.label}</span>
      <Arrow className="size-3" />
    </a>
  );
}

const titleClass =
  'm-0 text-fluid font-medium leading-[1.06] tracking-[-0.8px] text-ink [--d:22] [--m:24] [overflow-wrap:anywhere] lg:font-normal lg:leading-[28px] lg:tracking-normal';
const descClass = 'm-0 text-fluid leading-[1.5] text-ink-soft [--d:16] [--m:14] lg:tracking-[0.01em]';

/** `featured` is the big photo-led card; otherwise a row with a small image. The description is left out when there is none. */
export function DirectoryEntryCard({ item, featured }: { item: DirectoryItem; featured?: boolean }) {
  if (featured) {
    return (
      <article className={cx('-m-3 flex h-[calc(100%+1.5rem)] min-w-0 flex-col gap-3 p-3', cardHover)}>
        <Art photo={item.photo} className="h-[200px] w-full lg:h-[220px]" />
        {item.eyebrow && <p className={cx('m-0', eyebrow)}>{item.eyebrow}</p>}
        <h3 className={titleClass}>{item.title}</h3>
        {item.description && <p className={descClass}>{item.description}</p>}
        <div className="mt-auto flex flex-col gap-3 pt-1">
          {item.meta && <p className="m-0 text-[11px] leading-[16px] tracking-[0.01em] text-ink">{item.meta}</p>}
          <Action item={item} />
        </div>
      </article>
    );
  }
  // Phones (Figma 1067:2818): 80px square picture, title 22/28, text 14/20 muted, the eyebrow's
  // labels as outlined chips, then the link. From sm: the larger row with an eyebrow.
  const labels = item.eyebrow ? item.eyebrow.split(' · ') : [];
  return (
    <article className={cx('-mx-3 flex items-start gap-4 border-t border-surface-muted px-3 py-6 sm:gap-5 sm:border-line sm:py-5', cardHover)}>
      <Art photo={item.photo} className="size-[80px] sm:h-[116px] sm:w-[120px]" />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 self-stretch sm:gap-[6px]">
        {item.eyebrow && <p className={cx('m-0 hidden sm:block', eyebrow)}>{item.eyebrow}</p>}
        <h3 className={cx(titleClass, 'max-sm:text-[22px] max-sm:font-normal max-sm:leading-[28px] max-sm:tracking-normal')}>{item.title}</h3>
        {item.description && (
          <p className={cx(descClass, 'max-sm:leading-[20px] max-sm:tracking-[0.01em] max-sm:text-ink-muted')}>{item.description}</p>
        )}
        {labels.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1 p-0 sm:hidden">
            {labels.map((l) => (
              <li key={l} className="rounded-pill border border-[#888] bg-bg px-[6px] py-1 text-[11px] leading-[16px] tracking-[0.01em] text-ink">
                {l}
              </li>
            ))}
          </ul>
        )}
        {item.meta && <p className="m-0 text-[11px] leading-[16px] tracking-[0.01em] text-ink">{item.meta}</p>}
        <Action item={item} row />
      </div>
    </article>
  );
}
