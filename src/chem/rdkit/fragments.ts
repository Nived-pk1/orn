/**
 * A species made of several unbonded parts (step 8.7: MgBr2 or ZnI2 as ions) is laid out with the parts side by side, in the order they are
 * written, far enough apart that their labels never overlap. Only x and y of a V2000 molblock change; each part keeps its own shape (wedges
 * included) and the atoms keep their indexes. `undefined`: one part only, or a block this cannot read, and the drawing stays as RDKit's.
 */
/** Blank edge of a picture of separate parts: the label of an end ion reaches further than RDKit's own edge. */
export const SPREAD_PADDING = 0.12;
const GAP = 2.5; // coordinate units between two parts' atoms (a bond is 1.5): room for a charge and a two-letter label on either side

export function spreadFragments(block: string): string | undefined {
  const lines = block.split('\n');
  const counts = lines[3];
  if (counts === undefined || !counts.includes('V2000')) return undefined;
  const atoms = Number(counts.slice(0, 3));
  const bonds = Number(counts.slice(3, 6));
  if (!(atoms > 1)) return undefined;
  const root = Array.from({ length: atoms }, (_, i) => i);
  const find = (i: number): number => {
    let at = i;
    while (root[at] !== at) at = root[at] as number;
    return at;
  };
  for (const line of lines.slice(4 + atoms, 4 + atoms + bonds)) {
    const a = find(Number(line.slice(0, 3)) - 1);
    const b = find(Number(line.slice(3, 6)) - 1);
    root[Math.max(a, b)] = Math.min(a, b);
  }
  const parts = new Map<number, number[]>();
  for (let i = 0; i < atoms; i += 1) parts.set(find(i), [...(parts.get(find(i)) ?? []), i]);
  if (parts.size < 2) return undefined;
  const at = (i: number): readonly [number, number] => [Number((lines[4 + i] ?? '').slice(0, 10)), Number((lines[4 + i] ?? '').slice(10, 20))];
  const field = (value: number): string => value.toFixed(4).padStart(10);
  const moved = [...lines];
  let left = 0;
  for (const members of [...parts.values()]) {
    const xs = members.map((i) => at(i)[0]);
    const ys = members.map((i) => at(i)[1]);
    const dx = left - Math.min(...xs);
    const dy = -(Math.min(...ys) + Math.max(...ys)) / 2;
    for (const i of members) moved[4 + i] = field(at(i)[0] + dx) + field(at(i)[1] + dy) + (lines[4 + i] ?? '').slice(20);
    left += Math.max(...xs) - Math.min(...xs) + GAP;
  }
  return moved.join('\n');
}

/** Air two labels need, in drawing units (a bond is 54): with less they read as one word. */
const LABEL_AIR = 6;

/** True when two atoms' labels of a drawing touch: only then are the parts moved; a drawing that reads well stays RDKit's own. */
export function labelsTouch(svg: string): boolean {
  const boxes = new Map<string, { x0: number; x1: number; y0: number; y1: number }>();
  for (const found of svg.matchAll(/<path\s[^>]*?class=['"](atom-\d+)['"][^>]*?\sd=['"]([^'"]+)['"]/g)) {
    const numbers = (found[2] ?? '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const box = boxes.get(found[1] as string) ?? { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    numbers.forEach((value, i) => {
      if (i % 2 === 0) [box.x0, box.x1] = [Math.min(box.x0, value), Math.max(box.x1, value)];
      else [box.y0, box.y1] = [Math.min(box.y0, value), Math.max(box.y1, value)];
    });
    boxes.set(found[1] as string, box);
  }
  const all = [...boxes.values()];
  return all.some((a, i) => all.slice(i + 1).some((b) => a.x0 < b.x1 + LABEL_AIR && b.x0 < a.x1 + LABEL_AIR && a.y0 < b.y1 + LABEL_AIR && b.y0 < a.y1 + LABEL_AIR));
}
