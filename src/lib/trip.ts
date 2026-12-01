import type { Place, PlanMode, PlanPreference, Resource } from '../content/schema';
import type { Mode } from '../content/taxonomies';

// Rough trip estimates from the straight-line distance between place
// centroids. Shown as ranges and labeled as estimates on the page.

/** Streets aren't straight: route distance ≈ straight line × this. */
const DETOUR = 1.3;

const BIKE_MAX_MI = 8;

export function straightMiles(a: Place, b: Place): number {
  const R = 3958.8;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.centroid.lat - a.centroid.lat);
  const dLng = rad(b.centroid.lng - a.centroid.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.centroid.lat)) * Math.cos(rad(b.centroid.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function routeMiles(a: Place, b: Place): number {
  return straightMiles(a, b) * DETOUR;
}

const round5 = (min: number) => Math.max(5, Math.round(min / 5) * 5);

/** [low, high] minutes for a mode over `mi` route miles. */
export function estimateMinutes(mode: Mode, mi: number): [number, number] {
  const ranges: Partial<Record<Mode, [number, number]>> = {
    // 3 mph, ±15%
    walk: [(mi / 3.4) * 60, (mi / 2.6) * 60],
    // 9–12 mph, plus locking up
    bike: [(mi / 12) * 60 + 3, (mi / 9) * 60 + 5],
    // Wait + ride + walk to and from stops
    bus: [10 + (mi / 14) * 60, 20 + (mi / 10) * 60],
    // City traffic, plus finding parking
    drive: [(mi / 30) * 60 + 5, (mi / 20) * 60 + 12],
  };
  const [lo, hi] = ranges[mode] ?? ranges.bus!;
  const low = round5(lo);
  return [low, Math.max(low + 5, round5(hi))];
}

/** Single number for a card or headline: the middle of the estimate range. */
export function typicalMinutes([lo, hi]: [number, number]): number {
  return Math.round((lo + hi) / 2);
}

/** A card's id in the URL (?mode=): its own key, else its mode. */
export function cardKey(mode: PlanMode): string {
  return mode.key ?? mode.id;
}

export function isAirportTrip(from: Place, to: Place): boolean {
  return from.id === 'airport' || to.id === 'airport';
}

export function isStudentTrip(from: Place, to: Place): boolean {
  return [from, to].some((p) => p.tags?.includes('student'));
}

export interface CardPlan {
  mode: PlanMode;
  minutes: [number, number];
  /** Bike over 8 mi: shown collapsed as a "Long ride". */
  longRide: boolean;
}

/** Which cards appear, in ranked order. */
/** How much a dollar of fare weighs against time when ranking the cards. */
const MINUTES_PER_DOLLAR = 10;

export function planCards(modes: PlanMode[], from: Place, to: Place, prefs: PlanPreference[]): CardPlan[] {
  const mi = routeMiles(from, to);
  const airport = isAirportTrip(from, to);

  // Figma shows every way, in content order (walk, bike, bus, bus + walk, drive).
  // Only biking to the airport is left out (no safe bike route).
  const cards = modes
    .filter((m) => !(m.id === 'bike' && airport))
    .map((m) => {
      const [lo, hi] = estimateMinutes(m.id, mi);
      const f = m.minutesFactor ?? 1;
      const minutes: [number, number] = f === 1 ? [lo, hi] : [Math.max(5, Math.round((lo * f) / 5) * 5), Math.max(10, Math.round((hi * f) / 5) * 5)];
      return { mode: m, minutes, longRide: m.id === 'bike' && mi > BIKE_MAX_MI };
    });

  const prefScore = (c: CardPlan) =>
    prefs.reduce((sum, p) => {
      const i = p.ranking.indexOf(c.mode.id);
      return sum + (i === -1 ? p.ranking.length : i);
    }, 0);

  // Best first (Joy, 2026-12-01): a mix of time and cost, each dollar counting as MINUTES_PER_DOLLAR
  // minutes. Driving always comes last and long rides just before it; chips (when used) break ties,
  // then the content order (walk, bike, bus).
  const score = (c: CardPlan) => typicalMinutes(c.minutes) + (c.mode.dollars ?? 0) * MINUTES_PER_DOLLAR;
  const tier = (c: CardPlan) => (c.mode.id === 'drive' ? 2 : c.longRide ? 1 : 0);
  return cards.sort((a, b) => tier(a) - tier(b) || score(a) - score(b) || prefScore(a) - prefScore(b));
}

/** Fill a resource's deepLink with this trip; falls back to its plain url. */
export function handoffUrl(
  resource: Resource,
  trip: { from?: Place; to?: Place; fromText?: string; toText?: string; leaveAt?: Date },
  travelmode?: string,
): string {
  if (!resource.deepLink) return resource.url;
  const latLng = (p?: Place) => (p ? `${p.centroid.lat},${p.centroid.lng}` : '');
  const values: Record<string, string> = {
    from: trip.from?.mapsQuery ?? trip.fromText ?? '',
    to: trip.to?.mapsQuery ?? trip.toText ?? '',
    mode: travelmode ?? '',
    fromLatLng: latLng(trip.from),
    toLatLng: latLng(trip.to),
    fromName: trip.from?.mapsQuery ?? '',
    toName: trip.to?.mapsQuery ?? '',
    leaveAt: trip.leaveAt ? String(trip.leaveAt.getTime()) : '',
  };
  Object.assign(values, mapView(trip.from, trip.to));
  const url = new URL(resource.deepLink);
  for (const [key, value] of [...url.searchParams]) {
    const m = value.match(/^\{(\w+)\}$/);
    if (!m) continue;
    const filled = values[m[1]];
    if (filled) url.searchParams.set(key, filled);
    else url.searchParams.delete(key);
  }
  // A map view in the address's # part (Bike Streets: #zoom/lat/lng). Without a place
  // picked, drop the # so the map opens on its own default view.
  if (url.hash.includes('{')) {
    const hash = decodeURIComponent(url.hash).replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');
    url.hash = /\/\/|#\/|\/$/.test(hash) || hash === '#' ? '' : hash;
  }
  return url.toString();
}

/**
 * The map view that shows a trip: the midpoint of From and To and a zoom that fits both
 * (Mapbox / web-map zoom, sized for a ~360px-wide phone map; one place alone: zoom 14).
 */
export function mapView(from?: Place, to?: Place): Partial<Record<'midLat' | 'midLng' | 'zoom', string>> {
  const ends = [from, to].filter((p): p is Place => !!p);
  if (!ends.length) return {};
  const lat = ends.reduce((s, p) => s + p.centroid.lat, 0) / ends.length;
  const lng = ends.reduce((s, p) => s + p.centroid.lng, 0) / ends.length;
  let zoom = 14;
  if (ends.length === 2) {
    const metersPerDeg = 111_320;
    const dy = Math.abs(ends[0]!.centroid.lat - ends[1]!.centroid.lat) * metersPerDeg;
    const dx = Math.abs(ends[0]!.centroid.lng - ends[1]!.centroid.lng) * metersPerDeg * Math.cos((lat * Math.PI) / 180);
    const span = Math.max(dx, dy, 500);
    // Web-map zoom z shows 78,271.5 · cos(lat) / 2^z meters per pixel; fit the span in ~240px.
    zoom = Math.log2((78_271.5 * Math.cos((lat * Math.PI) / 180) * 240) / span);
  }
  zoom = Math.min(15.5, Math.max(10.5, zoom));
  return { midLat: lat.toFixed(5), midLng: lng.toFixed(5), zoom: zoom.toFixed(2) };
}
