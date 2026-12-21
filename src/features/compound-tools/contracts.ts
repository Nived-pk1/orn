/**
 * What the Check and compare page needs from outside (step 9.10, features T2, F1, F2): the canonical store and indexes (read only), the exam
 * choice, the Study-safe substance search, the name reader (T1), the chem worker's answers, and what selecting a card does. `src/app` fills it;
 * the feature imports no `src/app` and no other feature. Nothing it holds is saved: a typed compound lives as long as the page does.
 */
import type { ChemFactsData, FactNeeds } from '@/core/applicability';
import type { RouteQuery, RouteSearchResult } from '@/core/graph';
import type { RingWords } from '@/core/ring-directing';
import type { ChangeSet } from '@/core/dataset/contracts';
import type { ReadonlyIndexes } from '@/core/indexes/contracts';
import type { CanonicalState, RecordRef, StructureRep } from '@/core/schema';
import type { ActiveExamStore } from '@/ui/state';

export interface SubstanceHit {
  readonly ref: RecordRef;
  readonly title: string;
}

export type SubstanceSearchAnswer = { readonly ok: true; readonly hits: readonly SubstanceHit[] } | { readonly ok: false; readonly message: string };

/** The chem worker's answers: the data's own, or about typed compounds; `notes` say what could not be checked. */
export interface FactsReply {
  readonly data: ChemFactsData;
  readonly notes: readonly string[];
}

/** What the name reader made of a line of text: a structure and where it came from, or why not. */
export type ReadAnswer =
  | { readonly ok: true; readonly structure: StructureRep; readonly source: 'data' | 'smiles' | 'name'; readonly recordId?: string }
  | { readonly ok: false; readonly problems: readonly string[] };

export type RoutesAnswer = { readonly ok: true; readonly result: RouteSearchResult } | { readonly ok: false; readonly message: string; readonly cancelled?: true };

export interface ToolsPorts {
  readonly store: {
    getState(): CanonicalState;
    subscribe(listener: (changes: ChangeSet) => void): () => void;
  };
  readonly indexes: { current(): ReadonlyIndexes };
  readonly ui: { readonly exam: ActiveExamStore };
  searchSubstances(text: string, options: { readonly reagents: boolean }): Promise<SubstanceSearchAnswer>;
  readCompound(input: string, state: CanonicalState): Promise<ReadAnswer>;
  /** The data's own chemistry facts; absent: nothing that needs a structure is checked. */
  facts?(): Promise<FactsReply>;
  /** Facts about structures that are not in the data. Absent: a typed structure is not checked. */
  askFacts?(needs: FactNeeds): Promise<FactsReply>;
  /** Route search in the compute worker, with the data's chemistry facts; absent: no "Look for a route". */
  findRoutes?(query: RouteQuery, signal?: AbortSignal): Promise<RoutesAnswer>;
  /** The structure drawn as an image address, or undefined when it cannot be drawn. */
  draw?(structure: StructureRep): Promise<string | undefined>;
  /** Step 9.13: "Where it goes on the ring" for a card and a compound of this page (typed ones too). Absent: nothing is shown. */
  whereOnRing?(ctx: { readonly state: CanonicalState; readonly indexes: ReadonlyIndexes }, reactionId: string, compoundId: string): Promise<RingWords | undefined>;
  /** Shows a card in the inspector, as a card of any list does. */
  select(reactionId: string): void;
  readonly timers: { after(ms: number, run: () => void): () => void };
  readonly log: (type: string, message: string) => void;
}
