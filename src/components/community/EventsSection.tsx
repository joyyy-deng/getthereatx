import type { ReactNode } from 'react';
import type { Occurrence } from '../../data';
import { asset } from '../../lib/asset';
import { dateRail, nextText, recurrenceText } from '../../lib/eventText';
import { text } from '../../lib/i18n';
import { Arrow } from '../ui/Arrow';
import { PageLink } from '../ui/PageLink';

export interface EventsCopy {
  title: string;
  featuredLabel: string;
  linkLabel: string;
  empty: string;
}

/** Opens the event's own page on this site (Figma "Community Event Detail Template"). */
function EventLink({ o, className, children, label }: { o: Occurrence; className?: string; children: ReactNode; label: string }) {
  return (
    <PageLink to={`/community/events/${o.event.slug}`} className={className} label={label}>
      {children}
    </PageLink>
  );
}

/**
 * Figma "Things to do this weekend" (desktop 787:5340, phone 865:6214). From md up:
 * one featured event with a photo, then an agenda of the next events beside `aside`
 * (Explore Austin). Phones: one date list (the featured event in it too), then `aside`.
 * One entry per event (its next date); recurring events are one record. No filters (Joy, 2026-12-01).
 */
export function EventsSection({ events: all, copy, aside }: { events: Occurrence[]; copy: EventsCopy; aside: ReactNode }) {
  const events = all;

  // Featured: the next event that has a photo. The rest go in the agenda.
  const featured = events.find((o) => o.event.image);
  // Phones list the featured event too, in date order; from md up it has its own card.
  const agenda = events.filter((o) => o !== featured).slice(0, 4);
  const list = events.filter((o) => o === featured || agenda.includes(o));

  return (
    <section id="events" aria-labelledby="events-title" className="scroll-mt-[96px] px-article py-10 lg:py-14">
      <div className="flex flex-col gap-7 lg:gap-10">
        <h2
          id="events-title"
          className="m-0 text-fluid font-semibold leading-[1.15] tracking-[-0.01em] text-ink [--d:36] [--m:28] lg:leading-[1.05]"
        >
          {copy.title}
        </h2>

        {featured && (
          <article className="hidden md:flex md:flex-row md:items-stretch">
            <div className="h-[220px] bg-sky md:h-auto md:min-h-[236px] md:flex-1">
              <img loading="lazy" decoding="async"
                src={asset(featured.event.image!.src)}
                alt={featured.event.image!.alt}
                className="block size-full object-cover"
              />
            </div>
            {/* Figma "Featured event details" (787:5356): no label, title 22/28 Regular, date 14/20,
                text 16/24 muted, a green RSVP button (ink, not Figma's white: white on #74ab60 is 2.7:1). */}
            <div className="flex flex-col items-start gap-[18px] p-6 md:flex-1 lg:p-9">
              <h3 className="m-0 text-fluid font-medium leading-[1.08] tracking-[-0.03em] text-ink [--d:22] [--m:36] lg:font-normal lg:leading-[28px] lg:tracking-normal">
                {text(featured.event.title)}
              </h3>
              <p className="m-0 text-[14px] leading-[1.5] text-ink lg:leading-[20px] lg:tracking-[0.01em]">
                {nextText(featured.start, featured.end)}
                {recurrenceText(featured.event) && <> · {recurrenceText(featured.event)}</>}
              </p>
              <p className="m-0 text-[16px] leading-[1.5] tracking-[0.01em] text-ink-muted lg:leading-[24px]">{text(featured.event.blurb)}</p>
              <EventLink
                o={featured}
                label={`${copy.linkLabel}: ${text(featured.event.title)}`}
                className="btn-slant flex min-h-[44px] items-center gap-3 border-2 border-ink bg-white px-5 text-[14px] font-semibold leading-[20px] tracking-[0.01em] text-ink"
              >
                {copy.linkLabel}
                <Arrow className="size-3" />
              </EventLink>
            </div>
          </article>
        )}

        <div className="flex flex-col gap-7 lg:flex-row lg:items-start lg:gap-14">
          {events.length === 0 ? (
            <p className="m-0 border-t border-line py-6 text-[16px] text-ink-muted lg:w-[46%]">{copy.empty}</p>
          ) : (
            list.length > 0 && (
              <ul className="m-0 flex list-none flex-col p-0 lg:w-[44%] lg:shrink-0 lg:gap-[13px]">
                {list.map((o) => {
                  const rail = dateRail(o.start);
                  return (
                    <li key={o.event.id} className={o === featured ? 'md:hidden' : undefined}>
                      <EventLink
                        o={o}
                        label={`${text(o.event.title)}, ${nextText(o.start, o.end)}`}
                        className="group flex items-start gap-6 border-t border-surface-muted py-[22px]"
                      >
                        <span className="flex w-16 shrink-0 flex-col gap-[3px]" aria-hidden="true">
                          <span className="text-[12px] font-semibold leading-[16px] tracking-[0.01em] text-ink">{rail.month}</span>
                          <span className="text-fluid font-semibold leading-[1.05] tracking-[-0.01em] text-ink [--d:45] [--m:44]">{rail.day}</span>
                          <span className="text-[12px] font-semibold leading-[16px] tracking-[0.01em] text-ink-muted">{rail.weekday}</span>
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-[7px]">
                          <span className="text-[22px] font-normal leading-[28px] text-ink u-draw">
                            {text(o.event.title)}
                          </span>
                          <span className="text-[14px] leading-[20px] tracking-[0.01em] text-ink">{nextText(o.start, o.end)}</span>
                          <span className="text-[16px] leading-[24px] tracking-[0.01em] text-ink-muted">{text(o.event.blurb)}</span>
                        </span>
                        <span className="flex min-h-[44px] items-center text-ink-soft">
                          <Arrow />
                        </span>
                      </EventLink>
                    </li>
                  );
                })}
              </ul>
            )
          )}
          <div className="lg:flex-1">{aside}</div>
        </div>
      </div>
    </section>
  );
}
