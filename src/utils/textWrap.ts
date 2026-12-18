const segmenterCache = new Map<string, string>();

const wordSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('th', { granularity: 'word' })
    : null;

/**
 * Inserts zero-width space (\u200B) break opportunities between Thai words
 * using Intl.Segmenter so multi-line text wraps cleanly at natural word boundaries
 * without mid-word breaks or clipped tone marks.
 */
export function segmentThaiText(text: string): string {
  if (!text || !wordSegmenter) return text;

  const cached = segmenterCache.get(text);
  if (cached !== undefined) return cached;

  const parts: string[] = [];
  for (const { segment } of wordSegmenter.segment(text)) {
    parts.push(segment);
  }

  let result = '';
  for (let i = 0; i < parts.length; i += 1) {
    const current = parts[i];
    const next = parts[i + 1];
    result += current;
    if (
      next !== undefined &&
      !/\s$/.test(current) &&
      !/^\s/.test(next) &&
      !/^[,.;:!?)\]}'"/-]/.test(next)
    ) {
      result += '\u200B';
    }
  }

  if (segmenterCache.size > 500) {
    segmenterCache.clear();
  }
  segmenterCache.set(text, result);
  return result;
}
