/**
 * The runner of the ring-directing cases (`cases-rules-eas.json`, step 9.13): a compound by name or structure code (read as the page reads
 * it), a card by name, the case's own ring numbering and the positions it expects, or "not_sure". The case numbers the ring by its groups
 * ("C1 carries the CH3, C4 the NO2."); the answer is turned to that numbering by comparing the formula of each group. Test support only.
 */
import { z } from 'zod';
import { directingNeeds, directRing, neighboursOf, smilesGraph, takesTheRing, type DirectingAnswer, type DirectingApplies, type DirectingRules, type SmilesGraph } from '@/core/ring-directing';
import type { CanonicalState, Reaction, SpeciesId, StructureRep } from '@/core/schema';
import { fold } from '@/core/text';
import type { CaseWorld } from './case-world';

export const DirectFileSchema = z.array(
  z.strictObject({
    id: z.string(),
    compound: z.string(),
    card: z.string(),
    numbering: z.string(),
    positions: z.union([z.array(z.number().int().min(1).max(6)), z.literal('not_sure')]),
    crowded: z.array(z.number().int().min(1).max(6)).optional(),
    page: z.string(),
    reasons: z.array(z.string()),
  }),
);
export type DirectCase = z.infer<typeof DirectFileSchema>[number];

export interface DirectResult {
  readonly id: string;
  readonly verdict: 'PASS' | 'FAIL' | 'NOT_RUNNABLE';
  readonly detail: string;
  /** Whether the app would show the answer on this card for this compound. */
  readonly shown?: boolean;
  readonly patterns?: number;
}

type Formula = Readonly<Record<string, number>>;

/** "CH3", "N(CH3)3+", "COOCH3"; "second phenyl ring" is C6H5. */
export function formulaOfToken(token: string): Formula | undefined {
  const text = token.includes('phenyl ring') ? 'C6H5' : token.replace(/[+-]+$/, '');
  const stack: Record<string, number>[] = [{}];
  const part = /\(|\)(\d*)|([A-Z][a-z]?)(\d*)/y;
  while (part.lastIndex < text.length) {
    const found = part.exec(text);
    if (found === null) return undefined;
    if (found[0] === '(') stack.push({});
    else if (found[0].startsWith(')')) {
      const inner = stack.pop();
      const outer = stack[stack.length - 1];
      if (inner === undefined || outer === undefined) return undefined;
      for (const [el, n] of Object.entries(inner)) outer[el] = (outer[el] ?? 0) + n * Number(found[1] || 1);
    } else {
      const top = stack[stack.length - 1] as Record<string, number>;
      top[found[2] as string] = (top[found[2] as string] ?? 0) + Number(found[3] || 1);
    }
  }
  return stack.length === 1 ? stack[0] : undefined;
}

const VALENCES: Readonly<Record<string, readonly number[]>> = { B: [3], C: [4], N: [3], O: [2], P: [3, 5], S: [2, 4, 6], F: [1], Cl: [1], Br: [1], I: [1] };

/** The formula of everything hanging on a ring carbon by the atom `first`. */
export function formulaOfBranch(graph: SmilesGraph, ringAtom: number, first: number): Formula {
  const next = neighboursOf(graph);
  const seen = new Set([ringAtom, first]);
  const todo = [first];
  const out: Record<string, number> = {};
  while (todo.length > 0) {
    const at = todo.pop() as number;
    const atom = graph.atoms[at] as SmilesGraph['atoms'][number];
    const used = graph.bonds.reduce((sum, b) => (b.a === at || b.b === at ? sum + (b.order === 1.5 ? 1 : b.order) : sum), 0);
    const h = atom.bracketH ?? (atom.aromatic ? Math.max(0, 3 - (next[at]?.length ?? 0)) : Math.max(0, (VALENCES[atom.element]?.find((v) => v >= used) ?? used) - used));
    out[atom.element] = (out[atom.element] ?? 0) + 1;
    if (h > 0) out['H'] = (out['H'] ?? 0) + h;
    for (const to of next[at] ?? []) {
      if (seen.has(to)) continue;
      seen.add(to);
      todo.push(to);
    }
  }
  return out;
}

const sameFormula = (a: Formula, b: Formula): boolean => Object.keys({ ...a, ...b }).every((el) => a[el] === b[el]);

/** The groups the case's numbering names, by locant; undefined when the sentence is not in the case file's form. */
export function numberingOf(text: string): ReadonlyMap<number, Formula> | undefined {
  const plain = (text.split(';')[0] as string).replace(/ \([^)]*\)/g, '').replace(/\.$/, '');
  const out = new Map<number, Formula>();
  for (const clause of plain.split(', ')) {
    const found = /^C(\d)(?: and C(\d))?(?: (?:carries|carry))?(?: the)? (.+)$/.exec(clause.trim());
    const formula = found === null ? undefined : formulaOfToken(found[3] as string);
    if (found === null || formula === undefined) return undefined;
    out.set(Number(found[1]), formula);
    if (found[2] !== undefined) out.set(Number(found[2]), formula);
  }
  return out;
}

const listWords = (list: readonly number[]): string => `[${list.join(', ')}]`;
const answerWords = (a: DirectingAnswer): string => (a.kind === 'positions' ? `${listWords(a.positions)}${a.crowded.length > 0 ? ` crowded ${listWords(a.crowded)}` : ''}` : a.kind === 'not_sure' ? `not sure (${a.reason})` : 'nothing to say');

/** Turns the answer to the case's numbering: every turn that puts the case's groups where it says must give the expected positions. */
export function compareAnswer(testCase: DirectCase, answer: DirectingAnswer, graph: SmilesGraph): { readonly passed: boolean; readonly detail: string } {
  const got = answerWords(answer);
  if (testCase.positions === 'not_sure') return { passed: answer.kind === 'not_sure', detail: got };
  const expected = `expected ${listWords(testCase.positions)}${testCase.crowded === undefined ? '' : ` crowded ${listWords(testCase.crowded)}`}, got ${got}`;
  if (answer.kind !== 'positions') return { passed: false, detail: expected };
  const named = numberingOf(testCase.numbering);
  if (named === undefined) return { passed: false, detail: `the numbering sentence could not be read: ${testCase.numbering}` };
  const next = neighboursOf(graph);
  const ring = new Set(answer.ringAtoms);
  const groups = answer.groups.map((group) => {
    const atom = answer.ringAtoms[group.locant - 1] as number;
    return { locant: group.locant, formula: formulaOfBranch(graph, atom, (next[atom] ?? []).find((n) => !ring.has(n)) as number) };
  });
  const turns = [0, 1, 2, 3, 4, 5].flatMap((start) => [1, 5].map((step) => (locant: number): number => ((start + step * (locant - 1)) % 6) + 1));
  const fitting = turns.filter((turn) => groups.length === named.size && groups.every((group) => sameFormula(named.get(turn(group.locant)) ?? {}, group.formula)));
  if (fitting.length === 0) return { passed: false, detail: `no numbering of the ring fits "${testCase.numbering}"` };
  const turned = (list: readonly number[], turn: (n: number) => number): string => listWords(list.map(turn).sort((a, b) => a - b));
  const passed = fitting.every((turn) => turned(answer.positions, turn) === listWords(testCase.positions as number[]) && turned(answer.crowded, turn) === listWords(testCase.crowded ?? []));
  const first = fitting[0] as (n: number) => number;
  return { passed, detail: passed ? '' : `expected ${listWords(testCase.positions)}${testCase.crowded === undefined ? '' : ` crowded ${listWords(testCase.crowded)}`}, got ${turned(answer.positions, first)} crowded ${turned(answer.crowded, first)}` };
}

export interface DirectingData {
  readonly rules: DirectingRules;
  readonly applies: DirectingApplies;
}

export async function runDirectCase(state: CanonicalState, data: DirectingData, testCase: DirectCase, world: CaseWorld): Promise<DirectResult> {
  const out = (verdict: DirectResult['verdict'], detail: string): DirectResult => ({ id: testCase.id, verdict, detail });
  const read = await world.compounds(state, undefined, [testCase.compound]);
  const ref = read.refs[0];
  if (ref === undefined) return out('NOT_RUNNABLE', `cannot read the compound "${testCase.compound}": ${read.problems[0] ?? ''}`);
  const card = Object.values(state.records.reaction).find((one) => fold(one.name) === fold(testCase.card)) as Reaction | undefined;
  if (card === undefined) return out('NOT_RUNNABLE', `no card is named "${testCase.card}"`);
  if (!(card.reactionTypes ?? []).some((type) => data.applies.reactionTypeConceptIds.includes(type.conceptId))) return out('NOT_RUNNABLE', `"${testCase.card}" is not a card the rule table speaks about`);
  const structure = read.ctx.state.records.species[ref.id as SpeciesId]?.structure as StructureRep | undefined;
  const code = structure === undefined ? undefined : await world.canonical(structure);
  const graph = code === undefined ? undefined : smilesGraph(code);
  if (code === undefined || graph === undefined) return out('NOT_RUNNABLE', 'the structure could not be read');
  const needs = directingNeeds(data.rules, 'case', code, graph, data.applies.ringCarbonRows);
  const facts = needs.species.length === 0 ? undefined : await world.ask(needs);
  const compared = compareAnswer(testCase, directRing(data.rules, 'case', graph, (smarts, id) => facts?.matches[smarts]?.[id], data.applies.ringCarbonRows), graph);
  const shown = takesTheRing(read.ctx.state, read.ctx.indexes, data.applies, card.id, ref.id);
  return { ...out(compared.passed ? 'PASS' : 'FAIL', compared.detail), shown, patterns: needs.patterns.length * needs.species.length };
}
