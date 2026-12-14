/**
 * The name reader's grammar (feature T1): a systematic name of the JEE kind read into every structure it can mean. A backtracking reader over
 * the text; everything must be consumed, and a word it does not know stops it (refused, named). Stereo words, salts and fused rings are not
 * read. The caller (read-compound) asks RDKit whether the readings are one compound; two compounds mean a missing locant, and a refusal.
 */
import { build, MAX_READINGS, placeOnMol, TooMany, type Parent, type Suffix, type SuffixKind, type Unsat } from './build';
import { Mol } from './mol';
import { alkyl, BENZ_PLAIN, MULTIPLIERS, simpleSubstituents, STEMS, type BenzKind, type Loc, type Prefix, type Sub } from './vocab';

export type NameReading = { readonly ok: true; readonly smiles: readonly string[] } | { readonly ok: false; readonly problems: readonly string[] };

type Step<T> = Generator<readonly [T, number]>;
type Mode = 'plain' | 'ester' | 'anhydride';
const SIMPLE = simpleSubstituents();
const LIMIT = 150_000;

class Run {
  steps = 0;
  far = 0;
  constructor(readonly s: string) {}
  at(i: number): void {
    this.steps += 1;
    if (this.steps > LIMIT) throw new TooMany();
    if (i > this.far) this.far = i;
  }
}

function* lit(r: Run, i: number, word: string): Step<string> {
  if (r.s.startsWith(word, i)) {
    r.at(i + word.length);
    yield [word, i + word.length];
  }
}

function* locants(r: Run, i: number): Step<Loc[]> {
  const found = /^(?:\d+|n)(?:,(?:\d+|n))*/.exec(r.s.slice(i));
  if (found !== null) yield [found[0].split(',').map((x): Loc => (x === 'n' ? 'N' : Number(x))), i + found[0].length];
}

/** `-1,3-` : locants between hyphens (the opening hyphen is optional at the start of a name). */
function* hyphenLocs(r: Run, i: number, opening: boolean): Step<Loc[] | undefined> {
  yield [undefined, i];
  const from = r.s[i] === '-' ? i + 1 : opening ? i : -1;
  if (from < 0) return;
  for (const [locs, j] of locants(r, from)) if (r.s[j] === '-') yield [locs, j + 1];
}

function* mult(r: Run, i: number): Step<number> {
  yield [1, i];
  for (const [word, n] of MULTIPLIERS) for (const [, j] of lit(r, i, word)) yield [n, j];
}

const withHyphen = function* (i: number, r: Run): Step<null> {
  yield [null, i];
  if (r.s[i] === '-') yield [null, i + 1];
};

/** An alkyl or other group as a word of its own, or in brackets, possibly with prefixes of its own (the group of 2-methylpropyl). */
function* subName(r: Run, i: number): Step<Sub> {
  for (const [word, sub] of SIMPLE) for (const [, j] of lit(r, i, word)) yield [sub, j];
  if (r.s[i] === '(') for (const [sub, j] of body(r, i + 1)) if (r.s[j] === ')') yield [sub, j + 1];
}

/** The inside of a bracket, or of an ester's alcohol part: prefixes, then a chain read as a group: propyl, propan-2-yl. */
function* body(r: Run, i: number): Step<Sub> {
  for (const [items, j] of prefixes(r, i)) {
    for (const [word, sub] of SIMPLE) {
      for (const [, k] of lit(r, j, word)) for (const done of placeOnSub(sub, items)) yield [done, k];
    }
    for (const [n, k] of stems(r, j)) {
      for (const [, m] of lit(r, k, 'an')) {
        for (const [loc, p] of hyphenLocs(r, m, true)) {
          if (loc === undefined || loc.length !== 1 || typeof loc[0] !== 'number') continue;
          for (const [, q] of lit(r, p, 'yl')) for (const done of placeOnSub(alkyl(n), items, loc[0] - 1)) yield [done, q];
        }
      }
    }
  }
}

function placeOnSub(sub: Sub, items: readonly Prefix[], attach = sub.attach): Sub[] {
  if (items.length === 0) return [{ mol: sub.mol, attach }];
  // the attachment atom must keep a bond for the parent
  return placeOnMol(sub.mol, items).filter((mol) => mol.free(attach) >= 1).map((mol) => ({ mol, attach }));
}

function* stems(r: Run, i: number): Step<number> {
  for (const [word, n] of STEMS) for (const [, j] of lit(r, i, word)) yield [n, j];
}

function* prefixes(r: Run, i: number): Step<Prefix[]> {
  yield [[], i];
  for (const [locs, j] of hyphenLocs(r, i, true)) {
    for (const [count, k] of mult(r, j)) {
      if (locs !== undefined ? count !== 1 && count !== locs.length : false) continue;
      for (const [sub, m] of subName(r, k)) {
        for (const [, p] of withHyphen(m, r)) {
          const n = locs === undefined ? count : locs.length;
          if (locs !== undefined && n !== locs.length) continue;
          for (const [rest, q] of prefixes(r, p)) yield [[{ locs, count: n, sub }, ...rest], q];
        }
      }
    }
  }
}

function* unsaturation(r: Run, i: number): Step<Unsat[]> {
  for (const [, j] of lit(r, i, 'an')) yield [[], j];
  for (const [first, j] of group(r, i)) {
    yield [[first], j];
    for (const [second, k] of group(r, j)) yield [[first, second], k];
  }
}

function* group(r: Run, i: number): Step<Unsat> {
  for (const [, a] of lit(r, i, 'a')) yield* groupBody(r, a);
  yield* groupBody(r, i);
}

function* groupBody(r: Run, i: number): Step<Unsat> {
  for (const [locs, j] of hyphenLocs(r, i, false)) {
    if (locs?.some((l) => l === 'N')) continue;
    for (const [count, k] of mult(r, j)) {
      if (locs !== undefined && locs.length !== count) continue;
      for (const [word, order] of [['en', 2], ['yn', 3]] as const) for (const [, m] of lit(r, k, word)) yield [{ locs: locs as number[] | undefined, order, count }, m];
    }
  }
}

const WORDS: Readonly<Record<Mode, readonly (readonly [string, SuffixKind, boolean])[]>> = {
  plain: [['ol', 'ol', true], ['one', 'one', true], ['al', 'al', true], ['amine', 'amine', true], ['amide', 'amide', true], ['nitrile', 'nitrile', false], ['oic acid', 'acid', true], ['oyl chloride', 'acylCl', true]],
  ester: [['oate', 'ester', true]],
  anhydride: [['oic', 'acyl', true]],
};

function* suffixes(r: Run, i: number, mode: Mode): Step<Suffix | undefined> {
  for (const [, j] of lit(r, i, 'e')) yield [undefined, j];
  for (const [word, kind, vowel] of WORDS[mode]) {
    // one group, the parent's final e gone before a vowel: propan-2-ol, ethanol
    if (vowel) {
      for (const [locs, j] of hyphenLocs(r, i, false)) {
        if (locs !== undefined && (locs.length !== 1 || locs.some((l) => l === 'N'))) continue;
        for (const [, k] of lit(r, j, word)) yield [{ kind, locs: locs as number[] | undefined, count: 1 }, k];
      }
    }
    // the e stays before a multiplier and before a consonant: propane-1,2-diol, butanedioic acid, ethanenitrile
    for (const [, e] of lit(r, i, 'e')) {
      for (const [locs, j] of hyphenLocs(r, e, false)) {
        if (locs?.some((l) => l === 'N')) continue;
        for (const [count, k] of mult(r, j)) {
          if ((locs !== undefined && locs.length !== count) || (vowel && count === 1)) continue;
          for (const [, m] of lit(r, k, word)) yield [{ kind, locs: locs as number[] | undefined, count }, m];
        }
      }
    }
  }
}

function* parents(r: Run, i: number, mode: Mode): Step<Parent> {
  const kinds: readonly BenzKind[] = mode === 'plain' ? BENZ_PLAIN : mode === 'ester' ? ['benzoate'] : ['benzoic'];
  for (const kind of kinds) for (const [, j] of lit(r, i, kind)) yield [{ type: 'benz', kind }, j];
  for (const [ring, a] of [[false, i], ...[...lit(r, i, 'cyclo')].map(([, j]) => [true, j] as const)] as const) {
    for (const [n, b] of stems(r, a)) {
      for (const [unsat, c] of unsaturation(r, b)) {
        for (const [suffix, d] of suffixes(r, c, mode)) yield [{ type: 'chain', n, ring, unsat, suffix }, d];
      }
    }
  }
}

/** A whole word: prefixes then a parent, read to the end of `r.s`. */
function* substitutive(r: Run, mode: Mode): Generator<Parent & { readonly prefixes: readonly Prefix[] }> {
  for (const [items, i] of prefixes(r, 0)) for (const [parent, j] of parents(r, i, mode)) if (j === r.s.length) yield { ...parent, prefixes: items };
}

function* wholeSub(r: Run): Generator<Sub> {
  for (const [sub, j] of body(r, 0)) if (j === r.s.length) yield sub;
}

const toSmiles = (mols: readonly Mol[]): string[] => [...new Set(mols.map((m) => m.toSmiles()))];

function readSubstitutive(text: string, mode: Mode, ester?: Sub): { readonly mols: Mol[]; readonly run: Run } {
  const run = new Run(text);
  const mols: Mol[] = [];
  for (const one of substitutive(run, mode)) {
    const { prefixes: items, ...parent } = one;
    for (const built of build(parent as Parent, items, ester)) {
      if (mode === 'anhydride') {
        if (built.acylC === undefined) continue;
        const joined = built.mol.copy();
        const o = joined.add('O');
        joined.bond(built.acylC, o);
        joined.graft(built.mol, built.acylC, o);
        mols.push(joined);
      } else mols.push(built.mol);
    }
  }
  return { mols, run };
}

const HALIDES: Readonly<Record<string, string>> = { fluoride: 'F', chloride: 'Cl', bromide: 'Br', iodide: 'I' };

function groupsOf(text: string): Sub[] {
  const run = new Run(text);
  return [...wholeSub(run)];
}

function radical(words: readonly string[]): Mol[] | undefined {
  const last = words.at(-1);
  const head = words.slice(0, -1);
  if (last === undefined || head.length === 0) return undefined;
  const join = (a: Sub, b: Sub, via: (m: Mol, at: number) => number): Mol => {
    const m = new Mol();
    const mid = via(m, -1);
    m.graft(a.mol, a.attach, mid);
    m.graft(b.mol, b.attach, mid);
    return m;
  };
  if (last in HALIDES && head.length === 1) {
    return groupsOf(head[0] as string).map((g) => {
      const m = g.mol.copy();
      const x = m.add(HALIDES[last] as string);
      m.bond(g.attach, x);
      return m;
    });
  }
  if (last !== 'ether' && last !== 'ketone') return undefined;
  const pairs: [Sub[], Sub[]] | undefined = head.length === 2 ? [groupsOf(head[0] as string), groupsOf(head[1] as string)] : head.length === 1 && head[0]?.startsWith('di') ? [groupsOf(head[0].slice(2)), groupsOf(head[0].slice(2))] : undefined;
  if (pairs === undefined) return undefined;
  const out: Mol[] = [];
  for (const a of pairs[0]) {
    for (const b of pairs[1]) {
      if (last === 'ether') out.push(join(a, b, (m) => m.add('O')));
      else {
        out.push(join(a, b, (m) => {
          const c = m.add('C');
          const o = m.add('O');
          m.bond(c, o, 2);
          return c;
        }));
      }
    }
  }
  return out;
}

/** The chunk of the name where reading stopped: what to tell the student could not be understood. */
function stoppedAt(text: string, far: number): string {
  const start = Math.max(text.lastIndexOf('-', far - 1), text.lastIndexOf(' ', far - 1), text.lastIndexOf('(', far - 1), text.lastIndexOf(',', far - 1)) + 1;
  const chunk = /^[^-,() ]*/.exec(text.slice(start))?.[0] ?? '';
  return chunk === '' ? text.slice(start, start + 12) : chunk;
}

export function parseName(input: string): NameReading {
  const text = input.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
  if (text === '') return { ok: false, problems: ['no name was given'] };
  try {
    let far = 0;
    const words = text.split(' ');
    const attempts: (() => { mols: Mol[]; far: number })[] = [() => { const one = readSubstitutive(text, 'plain'); return { mols: one.mols, far: one.run.far }; }];
    if (words.length >= 2) {
      attempts.push(() => ({ mols: radical(words) ?? [], far: 0 }));
      if (words.at(-1) === 'anhydride' && words.length === 2) attempts.push(() => { const one = readSubstitutive(words[0] as string, 'anhydride'); return { mols: one.mols, far: one.run.far }; });
      attempts.push(() => {
        const alcohol = groupsOf(words[0] as string);
        const rest = words.slice(1).join(' ');
        const mols: Mol[] = [];
        let reached = 0;
        for (const sub of alcohol) {
          const one = readSubstitutive(rest, 'ester', sub);
          mols.push(...one.mols);
          reached = Math.max(reached, one.run.far);
        }
        return { mols, far: reached };
      });
    }
    for (const attempt of attempts) {
      const one = attempt();
      far = Math.max(far, one.far);
      const smiles = toSmiles(one.mols);
      if (smiles.length > MAX_READINGS) return { ok: false, problems: [`"${input.trim()}" can be read in too many ways`] };
      if (smiles.length > 0) return { ok: true, smiles };
    }
    return { ok: false, problems: [far < text.length ? `cannot read "${stoppedAt(text, far)}"` : `"${input.trim()}": the groups do not fit the structure`] };
  } catch (error) {
    if (error instanceof TooMany) return { ok: false, problems: [`"${input.trim()}" can be read in too many ways`] };
    throw error;
  }
}
