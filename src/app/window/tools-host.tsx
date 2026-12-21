/**
 * The Check and compare page on the canvas (step 9.10): the app fills the feature's ports from the app-level services (search, the name
 * reader of T1, the chem worker's facts table, the depiction service). Its own lazy chunk in BOTH editions. Nothing here edits a record.
 */
import { useEffect, useMemo, useRef } from 'react';
import { factNotes } from '@/core/graph';
import { ToolsView, type ToolsPorts } from '@/features/compound-tools';
import { useNavigator } from '@/features/navigator';
import type { RecordRef, StructureRep } from '@/core/schema';
import { createNameReader } from '@/app/services/name-reader';
import { createFactsTable } from '@/workers/chem/applicability-table';
import { useApp } from './context';
import { ringPortFor } from './ring-switch';
import { routeFactsFor } from './route-facts';

const SUBSTANCE_KINDS = ['species', 'class'] as const;
const SUBSTANCE_LIMIT = 20;
const CHANNEL = 'tools';
const REAGENT_CHANNEL = 'tools-reagents';
const DRAWING = { width: 240, height: 150, showAtomMaps: false } as const;

export function ToolsHost() {
  const { services } = useApp();
  const { ports } = useNavigator();
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const held = urls.current;
    return () => {
      for (const url of held) URL.revokeObjectURL(url);
      held.clear();
    };
  }, []);
  const tools = useMemo<ToolsPorts>(() => {
    const chem = services.chem;
    const reader = chem === undefined ? undefined : createNameReader(chem, services.l4);
    const table = chem === undefined ? undefined : createFactsTable(chem);
    const baseFacts = chem === undefined ? undefined : routeFactsFor(chem, ports.store.getState, ports.indexes.current);
    const ring = ringPortFor(chem);
    return {
      ...(ring === undefined ? {} : { whereOnRing: ring }),
      store: ports.store,
      indexes: ports.indexes,
      ui: { exam: ports.ui.exam },
      async searchSubstances(text, options) {
        // a reagent box finds reagents AND compounds (water, ammonia and hydrogen are compounds in the data); the feature lists each once
        const [compounds, reagents] = await Promise.all([
          services.search.search(CHANNEL, { text, kinds: options.reagents ? ['species'] : [...SUBSTANCE_KINDS], limit: SUBSTANCE_LIMIT }),
          options.reagents ? services.search.search(REAGENT_CHANNEL, { text, kinds: ['reagent'], limit: SUBSTANCE_LIMIT }) : undefined,
        ]);
        const failed = [compounds, reagents].find((got) => got !== undefined && !got.ok);
        if (failed !== undefined && !failed.ok) return { ok: false, message: failed.message };
        const hits = [...(reagents?.ok === true ? reagents.value : []), ...(compounds.ok ? compounds.value : [])];
        return { ok: true, hits: hits.map((hit) => ({ ref: hit.ref as RecordRef, title: hit.title })) };
      },
      async readCompound(input, state) {
        if (reader === undefined) return { ok: false, problems: ['The structure engine is not available, so a name cannot be read.'] };
        const read = await reader.read(input, state);
        return read.ok ? { ok: true, structure: read.structure, source: read.source, ...(read.recordId === undefined ? {} : { recordId: read.recordId }) } : { ok: false, problems: read.problems };
      },
      ...(baseFacts === undefined ? {} : { facts: baseFacts }),
      ...(table === undefined
        ? {}
        : {
            askFacts: async (needs) => {
              const answer = await table(needs);
              return { data: answer.data, notes: factNotes(answer) };
            },
          }),
      ...(chem === undefined
        ? {}
        : {
            // the chem worker answers sanitised SVG text only; it becomes an image address, never inlined markup
            draw: async (structure: StructureRep) => {
              const made = await chem.depict(structure, DRAWING);
              if (!made.ok) return undefined;
              const url = URL.createObjectURL(new Blob([made.depiction.svg], { type: 'image/svg+xml' }));
              urls.current.add(url);
              return url;
            },
          }),
      findRoutes: async (query, signal) => {
        const facts = await baseFacts?.();
        return services.routes(facts === undefined ? query : { ...query, chemFacts: facts.data }, signal);
      },
      select: (reactionId) => ports.ui.family.getState().selectReaction(reactionId),
      timers: ports.timers,
      log: ports.log,
    };
  }, [ports, services]);
  return <ToolsView ports={tools} />;
}
