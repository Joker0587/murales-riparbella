import React from 'react';
import { optimizedImageUrl } from '../utils/images';

export default function GuideImage({ src, variant = 'card', sizes, ...props }) {
  if (!src) return <span className={'guide-image-placeholder '+(props.className||'')} role="img" aria-label={props.alt || 'Foto non disponibile'}>—</span>;
  const release = import.meta.env.VITE_IMAGE_RELEASE || '';
  const optimized = import.meta.env.PROD;
  const width = variant === 'thumb' ? 160 : variant === 'detail' ? 1280 : 640;
  const rendition = optimized ? optimizedImageUrl(src, width, release) : src;
  const responsive = optimized && variant !== 'thumb' && rendition !== src;
  return <img {...props} decoding="async" src={rendition}
    srcSet={responsive ? [
      optimizedImageUrl(src, 640, release) + ' 640w',
      optimizedImageUrl(src, 1280, release) + ' 1280w'
    ].join(', ') : undefined}
    sizes={responsive ? sizes || '(max-width: 700px) 100vw, 680px' : undefined}
    onError={event => {
      const image = event.currentTarget;
      if (rendition !== src && image.getAttribute('src') !== src) {
        image.removeAttribute('srcset');
        image.removeAttribute('sizes');
        image.src = src;
      }
    }}
  />;
}
