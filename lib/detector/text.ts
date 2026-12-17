export function countWords(text: string): number {
  return (text.match(/\p{L}[\p{L}\p{M}\p{N}'’-]*/gu) || []).length;
}
export interface Passage { text: string; start: number; end: number; words: number }
export function splitPassages(text: string, target = 100): Passage[] {
  // Preserve paragraph boundaries and original offsets before subdividing long paragraphs.
  const paragraphs = [...text.matchAll(/[^\r\n]+(?:\r?\n(?!\s*\r?\n)[^\r\n]+)*/gu)];
  if (paragraphs.length > 1) return paragraphs.flatMap(paragraph =>
    splitPassages(paragraph[0], target).map(part => ({...part, start: part.start + paragraph.index!, end: part.end + paragraph.index!}))
  );
  const words = [...text.matchAll(/\S+\s*/gu)];
  if (!words.length) return [];
  const result: Passage[] = [];
  let start = 0;
  for (let i = target; i < words.length; i += target) {
    const end = words[i].index!;
    result.push({ text: text.slice(start, end), start, end, words: countWords(text.slice(start, end)) });
    start = end;
  }
  result.push({ text: text.slice(start), start, end: text.length, words: countWords(text.slice(start)) });
  return result;
}
export interface Assessment extends Passage { signal: number }
export function aggregate(passages: Assessment[]): number {
  const total = passages.reduce((n, p) => n + p.words, 0);
  return total ? passages.reduce((n, p) => n + p.signal * p.words, 0) / total : 0;
}
