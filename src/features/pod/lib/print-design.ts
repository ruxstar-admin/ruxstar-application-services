import type { PrintDesign, PrintFile } from '@/types/order';

/** "1-3, 5" as page numbers in order. */
export function pagesOf(range: string, total: number): number[] {
  const picked = new Set<number>();
  for (const part of range.split(',')) {
    const match = /^\s*(\d{1,5})(?:\s*[-–]\s*(\d{1,5}))?\s*$/.exec(part);
    if (!match) continue;
    for (let n = Math.max(1, Number(match[1])); n <= Math.min(total, Number(match[2] ?? match[1])); n++) picked.add(n);
  }
  return [...picked].sort((a, b) => a - b);
}

/** [1, 2, 3, 5] → "1-3, 5" */
export function rangeOf(pages: number[]): string {
  const runs: [number, number][] = [];
  for (const n of pages) {
    const last = runs[runs.length - 1];
    if (last && last[1] === n - 1) last[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(', ');
}

/** "2 in colour, 4 in black & white, with a cover" */
export function designLine(design: Pick<PrintDesign, 'files'>): string {
  const inside = design.files.filter((f) => !f.cover);
  const pages = inside.reduce((sum, f) => sum + f.pages, 0);
  const colour = inside.reduce((sum, f) => sum + (f.colourPages ? pagesOf(f.colourPages, f.pages).length : 0), 0);
  const cover = design.files.find((f) => f.cover)?.cover;
  return [
    colour === pages ? `${pages} in colour` : colour ? `${colour} in colour, ${pages - colour} in black & white` : `${pages} in black & white`,
    ...(cover ? [cover.spine ? 'with a cover and spine text' : 'with a cover'] : []),
  ].join(', ');
}

/** What the shop has to know about a file: which pages in which colour, or how to make the cover. */
export function printLines(file: PrintFile): string[] {
  if (file.cover) {
    const { colour, binding, doubleSided, first, spine } = file.cover;
    return [
      `Outer cover: ${colour === 'color' ? 'colour' : 'black & white'}`,
      `${binding}, ${doubleSided ? 'double-sided' : 'single-sided'}`,
      first === 'pdf' ? 'First inside page: page 1 of the document' : 'First inside page: the cover design, already in the inside pages file',
      spine ? `Spine text: "${spine.text}", reading ${spine.direction === 'down' ? 'top to bottom' : 'bottom to top'}, about ${spine.widthMm} mm wide` : 'Spine: leave it blank',
    ];
  }
  if (file.colourPages === undefined) return [];
  const colour = pagesOf(file.colourPages, file.pages);
  const bw = Array.from({ length: file.pages }, (_, i) => i + 1).filter((n) => !colour.includes(n));
  return [...(colour.length ? [`Colour (${colour.length}): ${rangeOf(colour)}`] : []), ...(bw.length ? [`Black & white (${bw.length}): ${rangeOf(bw)}`] : [])];
}

/** The design page with the choices made so far on the order. */
export function designUrl(url: string, choices: { shopId: string; options: Record<string, string>; copies: number; pageRange?: string }): string {
  const { paperSize, binding, doubleSided } = choices.options;
  const query = Object.entries({
    shop: choices.shopId,
    paper: paperSize,
    binding,
    sides: doubleSided ? '2' : '1',
    copies: String(choices.copies),
    pages: choices.pageRange?.trim(),
  }).flatMap(([key, value]) => (value ? [`${key}=${encodeURIComponent(value)}`] : []));
  return `${url}&${query.join('&')}`;
}
