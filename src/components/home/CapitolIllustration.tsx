import { asset } from '../../lib/asset';
import { cx } from '../../lib/cx';

// Figma home v1 hero picture (1094:3928, 451 × 448): the pale sky (a raster
// layer in Figma, 1px below the top) under the skyline, the sun, the road and the sloth on the bus.
// Scales as one picture from phone to desktop. Motion Lab "On the road" (index.css .hero-*): the
// lane lines rush, the bus bumps along, the skyline drifts. Layers are separate SVGs.
export function CapitolIllustration({ alt, className }: { alt: string; className?: string }) {
  const layer = 'absolute inset-0 block size-full max-w-none';
  return (
    <div role="img" aria-label={alt} className={cx('relative aspect-[451/448] overflow-hidden', className)}>
      <img src={asset('/images/home/hero-sky.webp')} alt="" className="absolute inset-x-0 bottom-0 top-[0.24%] block size-full max-w-none object-fill" />
      <img src={asset('/images/home/hero-skyline.svg')} alt="" className={cx(layer, 'hero-skyline')} />
      <img src={asset('/images/home/hero-sun.svg')} alt="" className={layer} />
      <div aria-hidden="true" className="hero-road">
        <i />
        <i />
      </div>
      <img src={asset('/images/home/hero-bus.svg')} alt="" className={cx(layer, 'hero-bus')} />
    </div>
  );
}
