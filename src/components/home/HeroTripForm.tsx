import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Place, Resource } from '../../content/schema';
import { Arrow } from '../ui/Arrow';
import { text } from '../../lib/i18n';
import { PlaceCombobox } from '../plan/PlaceCombobox';
import { pageHref } from '../../lib/pageLinks';

/** How long the arrow's fly-out and return take before Plan opens (index.css .arrow-exit: 700ms + 150ms delay). */
const ARROW_EXIT_MS = 850;

/** Motion Lab "Rolling examples": places the empty fields roll through (ids in places.json). */
const FROM_EXAMPLES = ['ut-austin', 'downtown', 'east-riverside', 'hyde-park'];
const TO_EXAMPLES = ['mueller', 'domain', 'zilker', 'airport'];

/**
 * Figma "Trip planner" card on Home (desktop 775:3259, phone 865:5600): sky card with one rounded
 * corner, From / To fields and a round navy button. Submitting opens
 * /plan?from=…&to=… (either can be empty).
 */
export function HeroTripForm({
  title,
  buttonLabel,
  fromPlaceholder,
  toPlaceholder,
  places,
  googleMaps,
}: {
  title: string;
  buttonLabel: string;
  fromPlaceholder: string;
  toPlaceholder: string;
  places: Place[];
  googleMaps?: Resource;
}) {
  const [from, setFrom] = useState<Place>();
  const [to, setTo] = useState<Place>();
  const navigate = useNavigate();
  const examples = (ids: string[]) =>
    ids.map((id) => places.find((p) => p.id === id)).filter((p): p is Place => !!p).map((p) => text(p.name));

  // The site's "Exit and return" arrow plays on click (not on hover), then Plan opens (Joy, 2026-12-01).
  const [going, setGoing] = useState(false);
  function planTrip() {
    if (going) return;
    const p = new URLSearchParams();
    if (from) p.set('from', from.id);
    if (to) p.set('to', to.id);
    const qs = p.toString();
    const planTo = qs ? `/plan?${qs}` : '/plan';
    // Inside WordPress the Plan page is another page: a plain page load (lib/pageLinks.ts).
    const wp = pageHref(planTo);
    const go = () => (wp ? window.location.assign(wp) : navigate(planTo));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
    setGoing(true);
    window.setTimeout(go, ARROW_EXIT_MS);
  }

  return (
    <form
      aria-labelledby="hero-trip-title"
      className="flex w-full flex-col gap-[14px] rounded-tr-[30px] bg-sky p-4 lg:gap-5 lg:rounded-tr-[37px] lg:px-5 lg:pb-8 lg:pt-5"
      onSubmit={(e) => {
        e.preventDefault();
        planTrip();
      }}
    >
      <h2
        id="hero-trip-title"
        className="m-0 text-fluid font-semibold leading-[1.15] tracking-[-0.01em] text-navy [--d:57] [--m:32] lg:leading-[1.05] lg:text-ink"
      >
        {title}
      </h2>
      {/* Phones (865:5600): From full width, then To beside the round button. From lg: both fields
          stacked on the left, the big button on the right. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[14px] lg:gap-6">
        <div className="col-span-2 lg:col-span-1">
          <PlaceCombobox
            label="From"
            placeholder={fromPlaceholder}
            places={places}
            value={from}
            other={to}
            otherNote="Your destination"
            side="from"
            googleMaps={googleMaps}
            onChange={setFrom}
            examples={examples(FROM_EXAMPLES)}
            tone="white"
            chevron={false}
          />
        </div>
        <div className="min-w-0">
          <PlaceCombobox
            label="To"
            placeholder={toPlaceholder}
            places={places}
            value={to}
            other={from}
            otherNote="Your starting point"
            side="to"
            googleMaps={googleMaps}
            onChange={setTo}
            examples={examples(TO_EXAMPLES)}
            tone="white"
            chevron={false}
          />
        </div>
        <button
          type="submit"
          aria-label={buttonLabel}
          // No hover animation (Joy 2026-11-19); the arrow flies out when clicked (index.css .arrow-click).
          data-go={going || undefined}
          className="arrow-click grid size-16 shrink-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 place-items-center rounded-pill bg-navy text-bg lg:size-[124px]"
        >
          <Arrow className="size-7 lg:size-10" />
        </button>
      </div>
    </form>
  );
}
