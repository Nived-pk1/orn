/**
 * The projection context of the page, with every typed compound in it (step 9.10, T2): the data and its facts, then for each line of text that
 * names a compound the data does not have, its structure's own facts, the families its groups put it in (`familiesByPattern`), and a record
 * that exists only in this context (`withCompound`). Lines are read when committed, never while typing. Nothing is stored; a changed dataset
 * makes the context again. A line the reader refuses is a reason in words, never a blank.
 *
 * Review of 15 Dec (F11): `status` is "checking" until every answer the chem worker owes is in (and again when the data changes), "failed" when
 * a port did not answer: the pages then show no verdict. A typed structure names the families it could not be checked against (no pattern); a
 * STORED compound is asked about too, under another id, and the families its structure also suggests are named, never used (ruling 3).
 */
import { useEffect, useMemo, useState } from 'react';
import { chemFactsOf, type ChemFactsData } from '@/core/applicability';
import { createDescriber, createScopeOf, familiesByPattern, familiesHeld, familiesWithoutPattern, mergeFacts, suggestedFamilies, transientNeeds, typedId, withCompound, type ProjectionContext } from '@/core/graph';
import type { CanonicalState, ClassId, RecordRef, StructureRep } from '@/core/schema';
import { useStore } from 'zustand';
import type { FactsReply, ReadAnswer, ToolsPorts } from './contracts';

export type SlotState =
  | { readonly state: 'empty' }
  | { readonly state: 'reading' }
  | { readonly state: 'refused'; readonly problems: readonly string[] }
  | {
      readonly state: 'ready';
      readonly ref: RecordRef;
      readonly name: string;
      readonly source: 'data' | 'smiles' | 'name';
      readonly structure: StructureRep;
      readonly typed: boolean;
      /** A typed structure: the families that have a card but no pattern, so it could not be checked against them. */
      readonly notCheckedAgainst: readonly string[];
      /** A stored compound: the families its structure also suggests that the data does not state (named, never used). */
      readonly alsoSuggested: readonly string[];
    };

/** What is said while the chemistry facts are awaited: no verdict is shown until they are in. */
export const CHECKING_WORDS = 'Checking the structure…';

export interface World {
  /** `checking`: the chemistry facts are not all in (no verdicts); `failed`: a port did not answer (said in `notes`, no verdicts). */
  readonly status: 'ready' | 'checking' | 'failed';
  readonly ctx: ProjectionContext;
  readonly slots: readonly SlotState[];
  /** What the chem worker could not answer, in words. */
  readonly notes: readonly string[];
  readonly describe: (ref: RecordRef) => string;
}

const EMPTY: SlotState = { state: 'empty' };
const unscoped = (): 'unmapped' => 'unmapped';
/** The id a STORED compound is asked about under, so that what its structure suggests never touches its own verdicts. */
const suggestId = (at: number): string => `spc_suggest-${at}`;
const MAX_NAMED = 6;
export const namedList = (names: readonly string[]): string => (names.length <= MAX_NAMED ? names.join(', ') : `${names.slice(0, MAX_NAMED).join(', ')} and ${names.length - MAX_NAMED} more`);
const failure = (error: unknown): string => (error instanceof Error ? error.message : String(error));

interface Read {
  readonly text: string;
  readonly answer: ReadAnswer;
}

/** An answer of the chem worker, kept with what it was asked about: another dataset or other structures make it "checking" again. */
type Held = { readonly state: CanonicalState; readonly key: string; readonly answer: FactsReply | { readonly failed: string } };

/** `texts`: the committed lines, one per slot ('' is an empty slot). Typed compounds get the ids `typedId(1)`, `typedId(2)` in slot order. */
export function useWorld(ports: ToolsPorts, given: readonly string[]): World {
  // the lines by value: a new array with the same lines must not make the reads again
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const texts = useMemo(() => given, [given.join('\u0001')]);
  const [version, setVersion] = useState(0);
  useEffect(() => ports.store.subscribe(() => setVersion((v) => v + 1)), [ports]);
  const active = useStore(ports.ui.exam, (s) => s.active);
  // `version` makes a new snapshot when the data moved
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const source = useMemo(() => ({ state: ports.store.getState(), indexes: ports.indexes.current() }), [ports, version]);
  const [base, setBase] = useState<Held | undefined>();
  const [reads, setReads] = useState<readonly (Read | undefined)[]>([]);
  const [asked, setAsked] = useState<Held | undefined>();

  useEffect(() => {
    let live = true;
    if (ports.facts === undefined) return undefined;
    const state = source.state;
    void ports
      .facts()
      .then((answer) => live && setBase({ state, key: '', answer }))
      .catch((error: unknown) => live && setBase({ state, key: '', answer: { failed: failure(error) } }));
    return () => {
      live = false;
    };
  }, [ports, source.state]);

  useEffect(() => {
    let live = true;
    setReads(texts.map(() => undefined));
    texts.forEach((text, at) => {
      if (text.trim() === '') return;
      void ports.readCompound(text, source.state).then((answer) => {
        if (live) setReads((held) => held.map((one, i) => (i === at ? { text, answer } : one)));
      });
    });
    return () => {
      live = false;
    };
  }, [ports, texts, source.state]);

  // every compound the chem worker is asked about, in slot order: a structure that is not in the data (its own id), and a stored one (a shadow id)
  const wanted = useMemo(() => {
    let n = 0;
    return texts.map((text, at) => {
      const read = reads[at];
      if (read === undefined || read.text !== text || !read.answer.ok) return undefined;
      if (read.answer.recordId !== undefined) return { id: suggestId(at), structure: read.answer.structure, typed: false as const, at };
      n += 1;
      return { id: typedId(n) as string, structure: read.answer.structure, typed: true as const, at };
    });
  }, [texts, reads]);
  const wantedKey = wanted.map((one) => (one === undefined ? '' : `${one.id}:${one.structure.value}`)).join('|');

  useEffect(() => {
    let live = true;
    const list = wanted.filter((one) => one !== undefined);
    if (list.length === 0 || ports.askFacts === undefined) {
      setAsked(undefined);
      return undefined;
    }
    const state = source.state;
    void Promise.resolve()
      .then(() => (ports.askFacts as NonNullable<ToolsPorts['askFacts']>)(transientNeeds(state, list)))
      .then((answer) => live && setAsked({ state, key: wantedKey, answer }))
      .catch((error: unknown) => live && setAsked({ state, key: wantedKey, answer: { failed: failure(error) } }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ports, wantedKey, source.state]);

  return useMemo(() => {
    const scopeOf = active === null ? unscoped : createScopeOf(source.indexes, active.examId, active.examVersionId);
    const baseHere = base !== undefined && base.state === source.state ? base : undefined;
    const askedHere = asked !== undefined && asked.state === source.state && asked.key === wantedKey ? asked : undefined;
    const needsAsk = ports.askFacts !== undefined && wanted.some((one) => one !== undefined);
    const baseReply = baseHere !== undefined && !('failed' in baseHere.answer) ? baseHere.answer : undefined;
    const askedReply = askedHere !== undefined && !('failed' in askedHere.answer) ? askedHere.answer : undefined;
    const failed: string[] = [
      ...(baseHere !== undefined && 'failed' in baseHere.answer ? [`The chemistry facts did not arrive: ${baseHere.answer.failed}`] : []),
      ...(askedHere !== undefined && 'failed' in askedHere.answer ? [`The structure check did not answer: ${askedHere.answer.failed}`] : []),
    ];
    const checking = (ports.facts !== undefined && baseHere === undefined) || (needsAsk && askedHere === undefined);
    const status: World['status'] = failed.length > 0 ? 'failed' : checking ? 'checking' : 'ready';
    const data: ChemFactsData | undefined = askedReply === undefined ? baseReply?.data : baseReply === undefined ? askedReply.data : mergeFacts(baseReply.data, askedReply.data);
    let ctx: ProjectionContext = { state: source.state, indexes: source.indexes, scopeOf, ...(data === undefined ? {} : { chemFacts: chemFactsOf(data) }) };
    const noPattern = needsAsk ? familiesWithoutPattern(source.state).map((family) => family.names.canonical) : [];
    const slots = texts.map((text, at): SlotState => {
      if (text.trim() === '') return EMPTY;
      const read = reads[at];
      if (read === undefined || read.text !== text) return { state: 'reading' };
      if (!read.answer.ok) return { state: 'refused', problems: read.answer.problems };
      const answer = read.answer;
      const mine = wanted[at];
      if (answer.recordId !== undefined) {
        const record = source.state.records.species[answer.recordId as never];
        const suggested = data === undefined || mine === undefined ? [] : suggestedFamilies(source.state, new Set<string>(familiesHeld(ctx, answer.recordId)), (smarts) => data.matches[smarts]?.[mine.id]);
        const also = suggested.map((id) => source.state.records.class[id]?.names.canonical ?? id);
        return { state: 'ready', ref: { kind: 'species', id: answer.recordId } as RecordRef, name: record?.names.canonical ?? text.trim(), source: answer.source, structure: answer.structure, typed: false, notCheckedAgainst: [], alsoSuggested: also };
      }
      if (mine === undefined) return { state: 'reading' };
      const families = data === undefined ? [] : familiesByPattern(source.state, (smarts) => data.matches[smarts]?.[mine.id]);
      const name = answer.source === 'smiles' ? 'Your structure' : text.trim();
      ctx = withCompound(ctx, answer.structure, families as ClassId[], name, mine.id as never);
      return { state: 'ready', ref: { kind: 'species', id: mine.id } as RecordRef, name, source: answer.source, structure: answer.structure, typed: true, notCheckedAgainst: noPattern, alsoSuggested: [] };
    });
    const notes = [...(baseReply?.notes ?? []), ...(askedReply?.notes ?? []), ...failed, ...(wanted.some((one) => one?.typed === true) && ports.askFacts === undefined ? ['A structure that is not in the data cannot be checked here.'] : [])];
    const describer = createDescriber(ctx.state);
    return { status, ctx, slots, notes: [...new Set(notes)], describe: (ref: RecordRef) => describer.describe(ref)?.name ?? ref.id };
  }, [source, active, base, asked, wantedKey, wanted, texts, reads, ports]);
}

