import { HeroTripForm } from '../components/home/HeroTripForm';
import { getPageContent, getPlaces, getResources } from '../data';
import { useContent } from '../lib/useContent';

/**
 * [gtatx_trip_form] on the WordPress Home: the prototype's "Plan a trip" card with the real
 * From / To fields. The words come from the shortcode (staff can change them in Elementor),
 * else from pages.json, like the prototype's Home.
 */
export function TripFormTool({ title, button }: { title?: string; button?: string }) {
  const data = useContent(async () => {
    const [copy, places, resources] = await Promise.all([getPageContent(), getPlaces(), getResources()]);
    return { hero: copy.home.hero, places, googleMaps: resources.find((r) => r.id === 'google-maps') };
  });
  if (!data) return null;
  return (
    <HeroTripForm
      title={title || data.hero.planTitle}
      buttonLabel={button || data.hero.button}
      fromPlaceholder="Origin"
      toPlaceholder="Destination"
      places={data.places}
      googleMaps={data.googleMaps}
    />
  );
}
