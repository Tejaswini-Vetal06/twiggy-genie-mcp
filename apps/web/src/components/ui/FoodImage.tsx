import { useEffect, useRef, useState } from 'react';
import { getFoodFallbackDataUri, getFoodPhotoUrl } from '../../utils/dishMedia';

export function FoodImage({
  nameOrCuisine,
  seedId = '',
  alt,
  className = '',
  fallbackCuisine = '',
}: {
  nameOrCuisine: string;
  seedId?: string;
  alt: string;
  className?: string;
  fallbackCuisine?: string;
}) {
  const primarySrc = getFoodPhotoUrl(nameOrCuisine, seedId, fallbackCuisine);
  const fallbackSrc = getFoodFallbackDataUri(nameOrCuisine, alt, fallbackCuisine);
  const [src, setSrc] = useState(primarySrc);
  const [loaded, setLoaded] = useState(false);
  const prevPrimaryRef = useRef(primarySrc);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (prevPrimaryRef.current !== primarySrc) {
      prevPrimaryRef.current = primarySrc;
      setSrc(primarySrc);
      setLoaded(false);
    }
  }, [primarySrc]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  return (
    <div className={`relative overflow-hidden bg-[#FFF1E8] ${className}`}>
      {!loaded && <div className="skeleton-shimmer absolute inset-0" />}
      <img
        ref={imgRef}
        src={src || fallbackSrc}
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (src !== fallbackSrc) {
            setSrc(fallbackSrc);
          } else {
            setLoaded(true);
          }
        }}
        className={`block h-full w-full object-cover ${loaded ? '' : 'invisible'}`}
      />
    </div>
  );
}
