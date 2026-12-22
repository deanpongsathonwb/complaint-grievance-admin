let cachedLogoDataUri: string | null = null;

export function getLogoDataUri(): string {
  if (cachedLogoDataUri !== null) {
    return cachedLogoDataUri;
  }

  if (typeof document !== 'undefined') {
    const container = document.getElementById('gas-logo');
    const svgEl = container?.querySelector('svg');
    if (svgEl) {
      const serialized = new XMLSerializer().serializeToString(svgEl);
      cachedLogoDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
      return cachedLogoDataUri;
    }
  }

  return '';
}
