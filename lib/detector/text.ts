export function countWords(text: string): number {
  return (text.match(/\p{L}[\p{L}\p{M}\p{N}'’-]*/gu) || []).length;
}
export interface Passage { text: string; start: number; end: number; words: number }
export function splitPassages(text: string, target = 100): Passage[] {
  if (!Number.isInteger(target) || target < 1) throw new RangeError('Invalid passage size');
  const result: Passage[] = [];
  // Blank lines are paragraph boundaries, including TXT files with CRLF.
  // Keep source offsets exact and subdivide only within a paragraph so a
  // short draft never loses its paragraph-level review locations.
  const paragraphs = /\S[\s\S]*?(?=(?:\r?\n)[\t ]*(?:\r?\n)|$)/gu;
  for (const paragraph of text.matchAll(paragraphs)) {
    const words = [...paragraph[0].matchAll(/\S+\s*/gu)];
    let start = paragraph.index;
    for (let i = target; i < words.length; i += target) {
      const end = paragraph.index + words[i].index!;
      const passage = text.slice(start, end);
      result.push({ text: passage, start, end, words: countWords(passage) });
      start = end;
    }
    const end = paragraph.index + paragraph[0].length;
    const passage = text.slice(start, end);
    if (countWords(passage)) result.push({ text: passage, start, end, words: countWords(passage) });
  }
  return result;
}
export interface Assessment extends Passage { signal: number }
export function aggregate(passages: Assessment[]): number {
  const total = passages.reduce((n, p) => n + p.words, 0);
  return total ? passages.reduce((n, p) => n + p.signal * p.words, 0) / total : 0;
}
