/**
 * The projection context of the page, with every typed compound in it (step 9.10, T2): the data and its facts, then for each line of text that
 * names a compound the data does not have, its structure's own facts, the families its groups put it in (`familiesByPattern`), and a record
 * that exists only in this context (`withCompound`). Lines are read when committed, never while typing. Nothing is stored; a changed dataset
 * makes the context again. A line the reader refuses is a reason in words, never a blank.
 */
import { useEffect, useMemo, useState } from 'react';
import { chemFactsOf, type ChemFactsData } from '@/core/applicability';
import { createDescriber, createScopeOf, familiesByPattern, mergeFacts, transientNeeds, typedId, withCompound, type ProjectionContext } from '@/core/graph';
import type { ClassId, RecordRef, StructureRep } from '@/core/schema';
import { useStore } from 'zustand';
import type { ReadAnswer, ToolsPorts } from './contracts';

export type SlotState =
  | { readonly state: 'empty' }
  | { readonly state: 'reading' }
  | { readonly state: 'refused'; readonly problems: readonly string[] }
  | { readonly state: 'ready'; readonly ref: RecordRef; readonly name: string; readonly source: 'data' | 'smiles' | 'name'; readonly structure: StructureRep; readonly typed: boolean };

export interface World {
  readonly ctx: ProjectionContext;
  readonly slots: readonly SlotState[];
  /** What the chem worker could not answer, in words. */
  readonly notes: readonly string[];
  readonly describe: (ref: RecordRef) => string;
}

const EMPTY: SlotState = { state: 'empty' };
const unscoped = (): 'unmapped' => 'unmapped';

interface Read {
  readonly text: string;
  readonly answer: ReadAnswer;
}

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
  const [base, setBase] = useState<{ readonly data: ChemFactsData; readonly notes: readonly string[] } | undefined>();
  const [reads, setReads] = useState<readonly (Read | undefined)[]>([]);
  const [typedFacts, setTypedFacts] = useState<{ readonly data: ChemFactsData; readonly notes: readonly string[] } | undefined>();

  useEffect(() => {
    let live = true;
    if (ports.facts === undefined) return undefined;
    void ports.facts().then((answer) => live && setBase(answer));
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

  // the structures that are not in the data, in slot order
  const typed = useMemo(() => {
    let n = 0;
    return texts.map((text, at) => {
      const read = reads[at];
      if (read === undefined || read.text !== text || !read.answer.ok || read.answer.recordId !== undefined) return undefined;
      n += 1;
      return { id: typedId(n), structure: read.answer.structure, at };
    });
  }, [texts, reads]);
  const typedKey = typed.map((one) => (one === undefined ? '' : `${one.id}:${one.structure.value}`)).join('|');

  useEffect(() => {
    let live = true;
    const wanted = typed.filter((one) => one !== undefined);
    if (wanted.length === 0 || ports.askFacts === undefined) {
      setTypedFacts(undefined);
      return undefined;
    }
    void ports.askFacts(transientNeeds(source.state, wanted)).then((answer) => live && setTypedFacts(answer));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ports, typedKey, source.state]);

  return useMemo(() => {
    const scopeOf = active === null ? unscoped : createScopeOf(source.indexes, active.examId, active.examVersionId);
    const data = typedFacts === undefined ? base?.data : base === undefined ? typedFacts.data : mergeFacts(base.data, typedFacts.data);
    let ctx: ProjectionContext = { state: source.state, indexes: source.indexes, scopeOf, ...(data === undefined ? {} : { chemFacts: chemFactsOf(data) }) };
    const slots = texts.map((text, at): SlotState => {
      if (text.trim() === '') return EMPTY;
      const read = reads[at];
      if (read === undefined || read.text !== text) return { state: 'reading' };
      if (!read.answer.ok) return { state: 'refused', problems: read.answer.problems };
      const answer = read.answer;
      if (answer.recordId !== undefined) {
        const record = source.state.records.species[answer.recordId as never];
        return { state: 'ready', ref: { kind: 'species', id: answer.recordId } as RecordRef, name: record?.names.canonical ?? text.trim(), source: answer.source, structure: answer.structure, typed: false };
      }
      const mine = typed[at];
      if (mine === undefined) return { state: 'reading' };
      const families = data === undefined ? [] : familiesByPattern(source.state, (smarts) => data.matches[smarts]?.[mine.id]);
      const name = answer.source === 'smiles' ? 'Your structure' : text.trim();
      ctx = withCompound(ctx, answer.structure, families as ClassId[], name, mine.id);
      return { state: 'ready', ref: { kind: 'species', id: mine.id } as RecordRef, name, source: answer.source, structure: answer.structure, typed: true };
    });
    const notes = [...(base?.notes ?? []), ...(typedFacts?.notes ?? []), ...(typed.some((one) => one !== undefined) && ports.askFacts === undefined ? ['A structure that is not in the data cannot be checked here.'] : [])];
    const describer = createDescriber(ctx.state);
    return { ctx, slots, notes: [...new Set(notes)], describe: (ref: RecordRef) => describer.describe(ref)?.name ?? ref.id };
  }, [source, active, base, typedFacts, texts, reads, typed, ports]);
}
