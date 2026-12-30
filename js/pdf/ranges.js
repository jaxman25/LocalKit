/* Lightweight PDF helpers shared by the workspace and engine. */

export function baseNameOf(name) {
  const value = String(name || 'document.pdf');
  const index = value.lastIndexOf('.');
  return (index > 0 ? value.slice(0, index) : value) || 'document';
}

export function isPdfFile(file) {
  if (!file) return false;
  const type = String(file.type || '').toLowerCase();
  return type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
}

/* Parse "1-3, 5" into zero-based page indices. */
export function parseRanges(input, pageCount) {
  const text = String(input || '').trim();
  if (!text) throw new Error('Enter page ranges such as 1-3, 5.');
  const result = [];
  const parts = text.split(/[,\s]+/).filter(Boolean);
  for (const part of parts) {
    const match = part.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!match) throw new Error(`"${part}" is not a page or range.`);
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      throw new Error(`Page range "${part}" is outside 1-${pageCount}.`);
    }
    const step = start <= end ? 1 : -1;
    for (let n = start; step > 0 ? n <= end : n >= end; n += step) result.push(n - 1);
  }
  if (!result.length) throw new Error('Enter at least one page.');
  return result;
}

/* Split-only ranges: each comma-separated token becomes its own output part. */
export function parseSplitParts(input, pageCount) {
  const text = String(input || '').trim();
  if (!text) throw new Error('Enter ranges such as 1-4, 5-10.');
  const tokens = text.split(',').map((part) => part.trim()).filter(Boolean);
  if (!tokens.length) throw new Error('Enter at least one page range.');
  return tokens.map((token, index) => ({
    label: `part-${index + 1}`,
    pages: parseRanges(token, pageCount)
  }));
}
