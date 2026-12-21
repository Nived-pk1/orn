/**
 * The Precursors view on the canvas (step 7.2a, ADR-042 style): the app composes the feature with the navigator's card host and the app's
 * route service, so the features never import each other. Its own lazy chunk in BOTH editions; the ports come from the app-level ports the
 * navigator and the search already use. Nothing here edits a record: selecting a reaction is the same UI event a family-page card sends.
 */
import { useMemo } from 'react';
import { PrecursorsView, type PrecursorPorts } from '@/features/precursor-explorer';
import { ReactionCardHost, useNavigator } from '@/features/navigator';
import type { RecordRef } from '@/core/schema';
import type { ExplorerFilter } from '@/ui/state';
import { EDITING } from '@/app/edition';
import { useApp } from './context';
import { useEditors } from './editors-access';
import { ringPortFor } from './ring-switch';
import { routeFactsFor } from './route-facts';

/** A route ends at, and starts from, a species or a class. Reagents are asked for apart, to be listed as at hand (step 9.3e). */
const SUBSTANCE_KINDS = ['species', 'class'] as const;
const SUBSTANCE_LIMIT = 20;
const CHANNEL = 'precursors';
const REAGENT_CHANNEL = 'precursors-reagents';

export function PrecursorsHost(props: { readonly onReactions: (filter: Partial<ExplorerFilter>) => void }) {
  const { onReactions } = props;
  const { services, inspector } = useApp();
  const editors = useEditors();
  const { ports } = useNavigator();
  const precursors = useMemo<PrecursorPorts>(() => {
    const ring = ringPortFor(services.chem);
    return {
      store: ports.store,
      indexes: ports.indexes,
      ui: { precursors: ports.ui.precursors, explorer: ports.ui.explorer, exam: ports.ui.exam, family: ports.ui.family },
      async searchSubstances(text, options) {
        // two asks, so that many matching compounds never push the reagents out of the list
        const [answer, reagents] = await Promise.all([
          services.search.search(CHANNEL, { text, kinds: [...SUBSTANCE_KINDS], limit: SUBSTANCE_LIMIT }),
          options?.reagents === true ? services.search.search(REAGENT_CHANNEL, { text, kinds: ['reagent'], limit: SUBSTANCE_LIMIT }) : undefined,
        ]);
        if (!answer.ok) return { ok: false, message: answer.message };
        if (reagents !== undefined && !reagents.ok) return { ok: false, message: reagents.message };
        return { ok: true, hits: [...answer.value, ...(reagents?.value ?? [])].map((hit) => ({ ref: hit.ref as RecordRef, title: hit.title })) };
      },
      findRoutes: (query, signal) => services.routes(query, signal),
      ...(services.chem === undefined ? {} : { facts: routeFactsFor(services.chem, ports.store.getState, ports.indexes.current) }),
      showReactionsMaking: (ref) => onReactions({ substanceIds: [ref.id], usedAs: 'product' }),
      openRoute: (routeId) => inspector.ui.inspector.getState().open({ kind: 'route', id: routeId }),
      // Studio only: the seed is made by a lazy module of the editing code, which the Study build never contains
      ...(EDITING && editors !== null
        ? {
            saveAsRoute: (route) => {
              void import('@/core/editing/route-seed').then(({ routeSeedOf }) => editors.startNew('route', routeSeedOf(route, (prefix) => services.drafts.newId(prefix))));
            },
          }
        : {}),
      select: (reactionId) => ports.ui.family.getState().selectReaction(reactionId),
      renderCard: (args) => <ReactionCardHost reactionId={args.reactionId} selected={args.selected} onSelect={args.onSelect} fallback={args.fallback} {...(args.outside === undefined ? {} : { outside: args.outside })} {...(args.examples === undefined ? {} : { examples: args.examples })} {...(args.exampleOf === undefined ? {} : { exampleOf: args.exampleOf })} {...(args.selectedId === undefined ? {} : { selectedId: args.selectedId })} {...(args.outsideOf === undefined ? {} : { outsideOf: args.outsideOf })} {...(args.note === undefined ? {} : { note: args.note })} />,
      ...(ring === undefined ? {} : { whereOnRing: (reactionId, compoundId) => ring({ state: ports.store.getState(), indexes: ports.indexes.current() }, reactionId, compoundId) }),
      timers: ports.timers,
      log: ports.log,
    };
  }, [ports, services, onReactions, inspector, editors]);
  return <PrecursorsView ports={precursors} />;
}
