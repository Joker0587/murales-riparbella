export const IMAGE_WIDTHS = [160, 640, 1280];

export function optimizedImageUrl(source, width, release = '') {
  if (!IMAGE_WIDTHS.includes(width) || typeof source !== 'string') return source;
  const match = /^\/images\/([a-z0-9._-]+\.(?:jpe?g|png))(?:\?[^#]*)?$/i.exec(source);
  if (!match) return source;
  return '/images/optimized/' + match[1] + '.' + width + '.webp' +
    (release ? '?v=' + encodeURIComponent(release) : '');
}
