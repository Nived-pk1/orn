/**
 * The shape of the group on one ring carbon (step 9.13), so two groups of one table row (methyl and ethyl) are not taken for identical ones.
 * The atoms reached from the group's first atom without passing the ring are labelled again and again by their neighbours, one round for each
 * atom of the structure; equal shapes under one `intern` mean equal groups. Bounded by the structure's length cap. Pure.
 */
import { neighboursOf, type SmilesGraph } from './smiles-graph';

export type Intern = (label: string) => number;

export function branchShape(graph: SmilesGraph, ring: readonly number[], root: number, intern: Intern): string {
  const next = neighboursOf(graph);
  const members = new Set([root]);
  for (const at of members) for (const to of next[at] ?? []) if (!ring.includes(to)) members.add(to);
  let labels = new Map([...members].map((i) => [i, intern(`${graph.atoms[i]?.text}|${i === root ? 'root' : ''}`)]));
  for (let round = 0; round < graph.atoms.length; round += 1) {
    const bonded = new Map<number, string[]>([...members].map((i) => [i, []]));
    for (const { a, b, order } of graph.bonds) {
      if (!members.has(a) || !members.has(b)) continue;
      bonded.get(a)?.push(`${order}:${labels.get(b)}`);
      bonded.get(b)?.push(`${order}:${labels.get(a)}`);
    }
    labels = new Map([...members].map((i) => [i, intern(`${labels.get(i)}(${(bonded.get(i) ?? []).sort().join()})`)]));
  }
  return [...labels.values()].sort((a, b) => a - b).join();
}
