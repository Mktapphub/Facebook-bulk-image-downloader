const MAX = 60;

/* Turns a post caption into a readable file name. Works for any script, including Bangla. */
export function toFileName(text) {
  const line = String(text || '')
    .replace(/(…|\.\.\.)?\s*(See more|আরও দেখুন)\s*$/i, '')
    .replace(/https?:\/\/\S+|www\.\S+/g, ' ')
    .split('\n')
    .map((part) => part
      .replace(/[^\p{L}\p{M}\p{N}\u200c\u200d .,_()'&-]/gu, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[^\p{L}\p{N}(]+|[^\p{L}\p{M}\p{N})]+$/gu, ''))
    .find(Boolean) || '';
  const chars = Array.from(line);
  if (chars.length <= MAX) return line;
  const cut = chars.slice(0, MAX + 1).join('');
  const space = cut.lastIndexOf(' ');
  return (space > MAX / 2 ? cut.slice(0, space) : chars.slice(0, MAX).join('')).replace(/[ .,_(&'-]+$/u, '');
}
