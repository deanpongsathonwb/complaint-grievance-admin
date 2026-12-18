let cachedLogoSrc: string | null = null;

export function getLogoSrc(): string {
  if (cachedLogoSrc) return cachedLogoSrc;

  if (typeof document !== 'undefined') {
    const tpl = document.getElementById('gas-logo-source') as HTMLTemplateElement | null;
    if (tpl) {
      const svgEl = tpl.content.querySelector('svg');
      const svgText = svgEl ? svgEl.outerHTML : tpl.innerHTML.trim();
      if (svgText.startsWith('<svg')) {
        cachedLogoSrc = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
        return cachedLogoSrc;
      }
    }
  }

  const base = import.meta.env.BASE_URL || '/';
  cachedLogoSrc = `${base.endsWith('/') ? base : `${base}/`}favicon.svg`;
  return cachedLogoSrc;
}
