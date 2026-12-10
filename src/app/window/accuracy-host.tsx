/**
 * The content import where it opens (step 4a, Studio only, loaded when files are chosen): reads the files, runs the SAME planner as
 * `npm run content:check` with the chemistry worker's answers, shows the preview, and on Import dispatches ONE envelope, so one Undo
 * removes it exactly. The envelope names the revision the preview was made on: a dataset that changed meanwhile refuses it.
 */
import { useEffect, useRef, useState } from 'react';
import type { WindowServices } from './context';
import { factNeedsOf } from '@/core/applicability';
import { indexEngine } from '@/core/indexes';
import { LIMITS, type CanonicalState, type ClassId } from '@/core/schema';
import { createFactsTable } from '@/workers/chem/applicability-table';
import { AccuracyDialog, type AccuracyState } from '@/features/accuracy-import';
import { MAX_CONTENT_FILE_BYTES, planContentImport, type ContentFile, type ContentPlan, type ContentPorts } from '@/io/accuracy';
import { useApp } from './context';

const NO_ENGINE = 'the structure engine is not available, so it cannot be checked';

function portsOf(chem: WindowServices['chem'] | undefined, now: () => number, savedIds: () => readonly string[]): ContentPorts {
  const facts = chem === undefined ? undefined : createFactsTable(chem);
  return {
    savedIds,
    ...(facts === undefined
      ? {}
      : {
          async chemFacts(state: CanonicalState) {
            const lookup = indexEngine.build(state);
            return (await facts(factNeedsOf(state, (id) => lookup.speciesInClass(id as ClassId, { transitive: true }).map((member) => member.id)))).data;
          },
        }),
    now: () => new Date(now()).toISOString(),
    async parseSmiles(smiles) {
      if (chem === undefined) return { ok: false, error: NO_ENGINE };
      const answer = await chem.parse({ format: 'smiles', value: smiles });
      if (!answer.ok) return { ok: false, error: answer.error };
      return { ok: true, ...(answer.facts.formula === undefined ? {} : { formula: answer.facts.formula }), ...(answer.facts.charge === undefined ? {} : { charge: answer.facts.charge }) };
    },
    async checkSmarts(smarts) {
      if (chem === undefined) return { ok: false, error: NO_ENGINE };
      if (smarts.length > LIMITS.inlineStructure) return { ok: false, error: `longer than ${LIMITS.inlineStructure} characters` };
      const answer = await chem.matches([{ structure: { format: 'smiles', value: 'C' }, smarts }]);
      if (!answer.ok) return { ok: false, error: answer.error };
      const outcome = answer.value.outcomes[0];
      if (outcome === undefined) return { ok: false, error: NO_ENGINE };
      return outcome.ok ? { ok: true } : { ok: false, error: outcome.error };
    },
  };
}

/** A file over the limit is not read: a stand-in just over it is handed on, and the planner refuses it by name. */
const read = async (file: File): Promise<ContentFile> => ({ name: file.name, text: file.size > MAX_CONTENT_FILE_BYTES ? ' '.repeat(MAX_CONTENT_FILE_BYTES + 1) : await file.text() });

export function AccuracyHost(props: { readonly files: readonly File[]; readonly reason: string | undefined; readonly onClose: () => void }) {
  const { services, nowMs, mine } = useApp();
  const [state, setState] = useState<AccuracyState>({ phase: 'reading' });
  const made = useRef<{ readonly plan: ContentPlan; readonly revision: number } | null>(null);
  const { files } = props;

  useEffect(() => {
    let live = true;
    setState({ phase: 'reading' });
    const revision = services.store.getRevision();
    // a starred record may not be deleted by a card change, so the stars are loaded before the plan
    void Promise.all([Promise.all(files.map(read)), mine?.load()])
      .then(([texts]) => planContentImport(services.store.getState(), texts, portsOf(services.chem, nowMs ?? (() => 0), () => (mine?.records()?.starred() ?? []).map((ref) => ref.id))))
      .then((plan) => {
        if (!live) return;
        made.current = { plan, revision };
        setState({ phase: 'preview', preview: { files: files.length, rows: plan.rows, problems: plan.problems, warnings: plan.warnings, leftOut: plan.leftOut, conditional: plan.conditions.length, examples: plan.examples, cardChanges: plan.cardChanges, idMap: plan.idMap } });
      })
      .catch((error: unknown) => {
        if (live) setState({ phase: 'failed', message: `The files could not be checked (${error instanceof Error ? error.message : String(error)}). Nothing was changed.` });
      });
    return () => void (live = false);
  }, [files, services, nowMs, mine]);

  const run = (): void => {
    const current = made.current;
    if (current === null || current.plan.commands.length === 0 || state.phase !== 'preview') return;
    const result = services.store.dispatch({ label: `import content from ${files.length} file${files.length === 1 ? '' : 's'}`, commands: current.plan.commands, expectedRevision: current.revision });
    if (result.ok) setState({ phase: 'done', count: current.plan.rows.length, idMap: current.plan.idMap });
    else {
      const why = result.error.code === 'STALE_REVISION' ? 'the data changed since this preview was made; close it and choose the files again' : result.error.message;
      setState({ ...state, message: `Nothing was imported: ${why}.` });
    }
  };

  return <AccuracyDialog state={state} reason={props.reason} onImport={run} onClose={props.onClose} />;
}
