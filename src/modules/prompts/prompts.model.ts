export const categories = [
  { id: "buzos-nina", garment: "Buzos", audience: "Niña" },
  { id: "buzos-mujer", garment: "Buzos", audience: "Mujer" },
  { id: "remeras-nina", garment: "Remeras", audience: "Niña" },
  { id: "remeras-mujer", garment: "Remeras", audience: "Mujer" },
] as const;
export type CategoryId = typeof categories[number]["id"];
export type PromptTexts = Record<CategoryId, string>;
export function emptyPrompts(): PromptTexts {
  return { "buzos-nina": "", "buzos-mujer": "", "remeras-nina": "", "remeras-mujer": "" };
}
export type PromptBlock = { number: string | null; heading: string; text: string; start: number; end: number };

/** Reconoce encabezados numerados al inicio de línea sin cambiar el texto original. */
export function splitPrompt(text: string): PromptBlock[] {
  if (!text) return [];
  const starts: Array<{ start: number; number: string; heading: string }> = [];
  const lines = text.matchAll(/^[^\r\n]+/gm);
  const hasMarkdownSections = [...text.matchAll(/^##\s+\d{1,3}\s*[.)\]:\-–—]/gm)].length >= 2;
  for (const line of lines) {
    if (hasMarkdownSections && !/^##\s+\d{1,3}\s*[.)\]:\-–—]/.test(line[0])) continue;
    const match = line[0].match(/^(?: {0,3})(?:#{1,6}[ \t]+)?(?:\*\*|__)?(?:(\d{1,3})[ \t]*(?:[.)\]:\-–—]|(?:\uFE0F?\u20E3))|([🔟]))[ \t]*(.*)$/u);
    if (!match) continue;
    const number = match[1] ?? "10";
    const heading = (match[3] ?? "").replace(/(?:\*\*|__)$/u, "").trim();
    starts.push({ start: line.index ?? 0, number, heading });
  }
  const result: PromptBlock[] = [];
  if (!starts.length || starts[0]!.start > 0) {
    const end = starts[0]?.start ?? text.length;
    result.push({ number: null, heading: starts.length ? "Introducción" : "Texto sin numerar", text: text.slice(0, end), start: 0, end });
  }
  starts.forEach((item, index) => {
    const end = starts[index + 1]?.start ?? text.length;
    result.push({ ...item, end, text: text.slice(item.start, end) });
  });
  return result;
}
export function replaceBlock(text: string, block: PromptBlock, value: string): string {
  return text.slice(0, block.start) + value + text.slice(block.end);
}
