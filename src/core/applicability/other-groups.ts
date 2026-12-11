/**
 * Step 9.5 D (plan G2): the rest of the molecule. A reagent also attacks a family when the data holds a general reaction of that family that
 * needs nothing the step does not bring. A step is flagged only when EVERY reagent alternative it lists attacks some other family of the
 * compound. It is refused only when each of those attacks destroys the family (none of its products is of it), is made by a reductant or an
 * oxidant without a catalyst, and the target asked for still holds the family. Families are the stated ones (and the sub-family patterns the
 * data already asks about); a family nobody stated cannot be seen. Pure; the index is derived and kept per state.
 */
import type { CanonicalState, ClassId, Participant, Reaction, RecordRef } from '../schema';
import type { VerdictContext } from './contracts';
import { holdsClass } from './membership';

export interface Attack {
  /** The reagent (or partner) that attacks, as the attacking reaction names it. */
  readonly agent: RecordRef;
  /** The family of the compound it also reacts with. */
  readonly group: ClassId;
  /** The target cannot keep that family: the route is refused. */
  readonly refuse: boolean;
}

interface Agent {
  readonly key: string;
  readonly profile: string | undefined;
  readonly ref: RecordRef;
  /** A reactant partner or a catalyst is needed; a reagent is one of the alternatives. */
  readonly partner: boolean;
}

interface Entry {
  readonly reaction: Reaction;
  readonly group: ClassId;
  readonly agents: readonly Agent[];
  readonly catalysed: boolean;
}

const MAX_ANCESTORS = 64;

function ancestorsOf(state: CanonicalState, classId: string): ReadonlySet<string> {
  const out = new Set<string>();
  const waiting = [classId];
  for (let id = waiting.pop(); id !== undefined && out.size < MAX_ANCESTORS; id = waiting.pop()) {
    for (const parent of state.records.class[id as ClassId]?.parentIds ?? []) {
      if (out.has(parent)) continue;
      out.add(parent);
      waiting.push(parent);
    }
  }
  return out;
}

const related = (state: CanonicalState, a: string, b: string): boolean => a === b || ancestorsOf(state, a).has(b) || ancestorsOf(state, b).has(a);

const reagentOf = (state: CanonicalState, id: string) => state.records.reagent[id as keyof typeof state.records.reagent];

function agentOf(state: CanonicalState, p: Participant): Agent {
  const speciesId = p.ref.kind === 'reagent' ? reagentOf(state, p.ref.id)?.speciesId : undefined;
  return { key: speciesId === undefined ? `${p.ref.kind}:${p.ref.id}` : `species:${speciesId}`, profile: p.profileId, ref: { kind: p.ref.kind, id: p.ref.id } as RecordRef, partner: p.role !== 'reagent' };
}

/** The participants beside `carried` that act, under one variant (undefined: all of them). */
function agentsOf(state: CanonicalState, reaction: Reaction, carried: string, variantId: string | undefined): Agent[] {
  const listed = new Set<string>(reaction.conditionVariants.flatMap((v) => v.participantIds));
  const mine = new Set<string>(reaction.conditionVariants.find((v) => v.id === variantId)?.participantIds ?? []);
  return reaction.participants
    .filter((p) => p.id !== carried && (p.role === 'reagent' || p.role === 'reactant' || p.role === 'catalyst') && (variantId === undefined || !listed.has(p.id) || mine.has(p.id)))
    .map((p) => agentOf(state, p));
}

const variantsOrNone = (ids: readonly string[]): readonly (string | undefined)[] => (ids.length > 0 ? ids : [undefined]);

const INDEX = new WeakMap<CanonicalState, readonly Entry[]>();

function attacksIn(state: CanonicalState): readonly Entry[] {
  const held = INDEX.get(state);
  if (held !== undefined) return held;
  const out: Entry[] = [];
  for (const id of Object.keys(state.records.reaction).sort()) {
    const reaction = state.records.reaction[id as keyof typeof state.records.reaction] as Reaction;
    if (reaction.scope !== 'generic') continue;
    const catalysed = reaction.participants.some((p) => p.role === 'catalyst');
    for (const p of reaction.participants) {
      if (p.role !== 'reactant' || p.ref.kind !== 'class') continue;
      for (const variant of variantsOrNone(reaction.conditionVariants.map((v) => v.id))) {
        const agents = agentsOf(state, reaction, p.id, variant);
        if (agents.length > 0) out.push({ reaction, group: p.ref.id as ClassId, agents, catalysed });
      }
    }
  }
  INDEX.set(state, out);
  return out;
}

/** Each way of running the step: its partners with one of its reagents. */
function alternativesOf(agents: readonly Agent[]): readonly (readonly Agent[])[] {
  const partners = agents.filter((a) => a.partner);
  const reagents = agents.filter((a) => !a.partner);
  return reagents.length === 0 ? (partners.length === 0 ? [] : [partners]) : reagents.map((one) => [...partners, one]);
}

const same = (need: Agent, have: Agent): boolean => need.key === have.key && (need.profile === undefined || need.profile === have.profile);

/** The agent of `alternative` that makes the attacking reaction run, or undefined when it needs something the step does not bring. */
function bringsAll(entry: Entry, alternative: readonly Agent[]): Agent | undefined {
  const found = (need: Agent): Agent | undefined => alternative.find((have) => same(need, have));
  const partners = entry.agents.filter((a) => a.partner);
  const reagents = entry.agents.filter((a) => !a.partner);
  if (!partners.every((need) => found(need) !== undefined)) return undefined;
  if (reagents.length === 0) return partners.map(found)[0];
  return reagents.map(found).find((one) => one !== undefined);
}

/** A reductant, or an oxidant that is not an electrophile or a halogenating agent (those attack where the family is, as the step does). */
function isRedox(state: CanonicalState, agent: Agent): boolean {
  const families = new Set(Object.values(state.records.reagent).flatMap((r) => (`reagent:${r.id}` === agent.key || (r.speciesId !== undefined && `species:${r.speciesId}` === agent.key) ? r.families : [])));
  return families.has('reductant') || (families.has('oxidant') && !families.has('halogenating_agent') && !families.has('electrophile'));
}

const mainFamilies = (reaction: Reaction): string[] => reaction.outcomes.flatMap((o) => o.products.filter((p) => p.role === 'main' && p.ref.kind === 'class').map((p) => p.ref.id));

/** Whether both make a product of one family: for anything but a redox reagent that is one reaction at one site, seen from two families. */
const sameProducts = (state: CanonicalState, a: Reaction, b: Reaction): boolean => mainFamilies(a).some((x) => mainFamilies(b).some((y) => related(state, x, y)));

/** Whether the family is gone from what the attacking reaction says it makes. */
const destroys = (state: CanonicalState, entry: Entry): boolean =>
  entry.reaction.outcomes.every((o) => o.products.every((p) => p.ref.kind !== 'class' || !related(state, p.ref.id, entry.group)));

/**
 * What the step's reagents also attack in `startId`, or undefined when at least one way of running the step leaves every other family alone.
 * `carriedClass`: the family the step itself is written for; `targetId`: the compound asked for, when it is one.
 */
export function otherGroupAttack(ctx: VerdictContext, reaction: Reaction, participantId: string, variantIds: readonly string[], startId: string, targetId: string | undefined): Attack | undefined {
  const { state } = ctx;
  const carried = reaction.participants.find((p) => p.id === participantId)?.ref;
  if (carried?.kind !== 'class') return undefined;
  const candidates = variantsOrNone(variantIds.length > 0 ? variantIds : reaction.conditionVariants.map((v) => v.id));
  const alternatives = candidates.flatMap((variant) => alternativesOf(agentsOf(state, reaction, participantId, variant)));
  if (alternatives.length === 0) return undefined;
  const attacks = attacksIn(state).filter(
    (e) => e.reaction.id !== reaction.id && e.reaction.id !== reaction.instanceOfId && !related(state, e.group, carried.id) && holdsClass(ctx, e.group, startId) === true,
  );
  let flagged: Attack | undefined;
  let refused = true;
  for (const alternative of alternatives) {
    const hits = attacks.flatMap((entry) => {
      const agent = bringsAll(entry, alternative);
      if (agent === undefined || (!isRedox(state, agent) && sameProducts(state, reaction, entry.reaction))) return [];
      const refuse = targetId !== undefined && !entry.catalysed && isRedox(state, agent) && destroys(state, entry) && holdsClass(ctx, entry.group, targetId) === true;
      return [{ agent: agent.ref, group: entry.group, refuse }];
    });
    const worst = hits.find((hit) => hit.refuse) ?? hits[0];
    if (worst === undefined) return undefined;
    if (!worst.refuse) refused = false;
    flagged ??= worst;
  }
  return flagged === undefined ? undefined : { ...flagged, refuse: refused };
}
