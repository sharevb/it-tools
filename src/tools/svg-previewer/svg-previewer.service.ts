const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/**
 * Builds an image address for an SVG. A browser never runs scripts or loads outside
 * files for an SVG shown as an image, which is what makes untrusted files safe to preview.
 */
export function svgToImageUrl(svg: string): string {
  // Optional in a page, but required once the SVG is a file of its own.
  const withNamespace = svg.replace(/<svg(?=[\s>/])(?![^>]*\sxmlns\s*=)/i, `<svg xmlns="${SVG_NAMESPACE}"`);

  // An XML declaration is only valid at the very start.
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNamespace.trim())}`;
}
