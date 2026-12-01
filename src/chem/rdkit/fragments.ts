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
