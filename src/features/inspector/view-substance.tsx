/**
 * Species, class and reagent in the inspector (step 5.6a). L2: what it is; L3: its detail (properties, composition, profiles);
 * L4: notes, citations and tags. Every field that is shown is shown as stored; the raw record at L5 has the rest. No chemistry here.
 */
import { speciesUseLines } from '@/core/graph';
import type { ReadonlyIndexes } from '@/core/indexes/contracts';
import type { ChemicalClass, Reagent, RecordRef, Species } from '@/core/schema';
import type { Finding } from '@/core/validation';
import { useMemo } from 'react';
import { Connections } from './connections';
import { Depiction } from './depiction';
import { useInspectorEnv } from './env';
import { FactList, Facts, LevelSection } from './levels';
import { nameOfRecord } from './model/describe';
import { parameterPhrases } from './model/conditions';
import { RecordList } from './record-list';
import { RecordLink } from './rich-text';
import { CitationsAndTags, InlineNote, LinkFact, NoteFact, TextFact, words } from './view-parts';
import styles from './inspector.module.css';

export function SpeciesLevels(props: { readonly record: Species; readonly findings: readonly Finding[] }) {
  const { record } = props;
  const env = useInspectorEnv();
  const derived = env.ports.l4.derivedFormulaOf({ kind: 'species', id: record.id });
  const name = nameOfRecord(record);
  return (
    <>
      <LevelSection level={2} title="Identity">
        <Depiction structure={record.structure} name={name} fallback={record.formula} />
        <FactList label="Species identity">
          <TextFact label="Formula (entered)" value={record.formula} />
          <TextFact label="Formula (derived from the structure)" value={derived} />
          <TextFact label="IUPAC name" value={record.names.iupac} />
          <TextFact label="Common names" value={record.names.common.join(', ')} />
          <TextFact label="Also called" value={record.names.aliases.join(', ')} />
          <Facts label="Kind">{words(record.speciesKind)}</Facts>
          {record.charge === undefined ? null : <Facts label="Charge">{record.charge}</Facts>}
          <LinkFact label="Classes" refs={record.classIds.map((id) => ({ kind: 'class', id }))} />
        </FactList>
      </LevelSection>
      <LevelSection level={3} title="Detail">
        <FactList label="Species detail">
          {record.structure === undefined ? null : <Facts label={`Structure as entered (${record.structure.format})`}>{record.structure.value}</Facts>}
          {record.stereo === undefined ? null : <Facts label="Stereo form">{[words(record.stereo.kind), ...record.stereo.descriptors].join(', ')}</Facts>}
          <NoteFact label="Stereochemistry note" source={record.stereo?.note} />
          <TextFact label="Aromaticity" value={record.aromaticity === undefined ? undefined : words(record.aromaticity)} />
          <TextFact label="Isotopes" value={record.isotopeNote} />
          {record.properties.map((property, index) => (
            <Facts key={index} label={property.label ?? words(property.key)}>
              {property.value}
              <InlineNote label="Note" source={property.note} />
            </Facts>
          ))}
          <NoteFact label="Acid-base notes" source={record.acidBaseNotes} />
        </FactList>
        <SpeciesReactions record={record} />
      </LevelSection>
      <LevelSection level={4} title="Notes and sources">
        <FactList label="Species notes">
          <NoteFact label="Study notes" source={record.studyNotes} />
          <NoteFact label="Notes" source={record.notes} />
          <CitationsAndTags citations={record.citations} tags={record.tags} />
        </FactList>
        <Connections target={{ kind: 'species', id: record.id }} />
      </LevelSection>
    </>
  );
}

/** Most members of a class whose reactions are gathered for the list (a class of tens of thousands says so instead of scanning them all). */
const MAX_MEMBERS_SCANNED = 20_000;

/** The reactions that take a substance as a participant or make it as a product, sorted by ID, each once. */
const reactionsOfSubstances = (indexes: ReadonlyIndexes, refs: readonly RecordRef[]): { kind: 'reaction'; id: string }[] => {
  const ids = new Set<string>();
  for (const ref of refs) {
    for (const p of indexes.participationsOf(ref)) ids.add(p.reactionId);
    for (const p of indexes.productionsOf(ref)) ids.add(p.reactionId);
  }
  return [...ids].sort().map((id) => ({ kind: 'reaction', id }));
};

const MAX_VERDICT_LINES = 20;

/** The reactions that use a species: long lists are virtualised. */
function SpeciesReactions(props: { readonly record: Species }) {
  const env = useInspectorEnv();
  const reactions = useMemo(() => reactionsOfSubstances(env.ports.indexes.current(), [{ kind: 'species', id: props.record.id } as RecordRef]), [env, props.record.id]);
  // step 9.3c: what a limit says about this species. Above the list, not in its rows: they are virtualised and one line high
  const noted = useMemo(() => {
    const data = { state: env.state, indexes: env.ports.indexes.current() };
    return reactions.flatMap((one) => speciesUseLines(data, one.id, props.record.id).map((line) => ({ id: one.id, line })));
  }, [env, reactions, props.record.id]);
  return (
    <>
      <h4 className={styles.subheading}>Reactions that use it ({reactions.length})</h4>
      {noted.length === 0 ? null : (
        <ul aria-label="What the data says about this species in a general reaction">
          {noted.slice(0, MAX_VERDICT_LINES).map((one) => (
            <li key={`${one.id}:${one.line}`}>
              <RecordLink kind="reaction" id={one.id} />: <span className={styles.muted}>{one.line}</span>
            </li>
          ))}
        </ul>
      )}
      {noted.length <= MAX_VERDICT_LINES ? null : <p className={styles.muted}>{noted.length - MAX_VERDICT_LINES} more such lines are not shown.</p>}
      {reactions.length === 0 ? <p className={styles.muted}>No reaction takes it as a participant or makes it.</p> : <RecordList label="Reactions of this species" items={reactions} />}
    </>
  );
}

/** The members of a class and the reactions that use the class or any member: long lists, so virtualised. */
function ClassLists(props: { readonly record: ChemicalClass }) {
  const env = useInspectorEnv();
  const { record } = props;
  const lists = useMemo(() => {
    const indexes = env.ports.indexes.current();
    const direct = indexes.speciesInClass(record.id, { transitive: false });
    const everyMember = indexes.speciesInClass(record.id, { transitive: true });
    const scanned = everyMember.slice(0, MAX_MEMBERS_SCANNED);
    const reactions = reactionsOfSubstances(indexes, [{ kind: 'class', id: record.id } as RecordRef, ...scanned]);
    return { members: direct, reactions, cut: everyMember.length - scanned.length };
  }, [env, record.id]);
  return (
    <>
      <h4 className={styles.subheading}>Members ({lists.members.length})</h4>
      {lists.members.length === 0 ? <p className={styles.muted}>No species is listed as a member.</p> : <RecordList label="Members" items={lists.members} />}
      <h4 className={styles.subheading}>Reactions that use this class or its members ({lists.reactions.length})</h4>
      {lists.reactions.length === 0 ? <p className={styles.muted}>No reaction names this class or a member as a participant or a product.</p> : <RecordList label="Reactions of this class" items={lists.reactions} />}
      {lists.cut > 0 ? <p className={styles.muted}>{lists.cut} members were not scanned for reactions (the first {MAX_MEMBERS_SCANNED} were).</p> : null}
    </>
  );
}

export function ClassLevels(props: { readonly record: ChemicalClass; readonly findings: readonly Finding[] }) {
  const { record } = props;
  const name = nameOfRecord(record);
  return (
    <>
      <LevelSection level={2} title="Identity">
        <Depiction structure={record.generic?.structure} name={name} fallback={record.generic?.formulaText} />
        <FactList label="Class identity">
          <TextFact label="Formula" value={record.generic?.formulaText} />
          <TextFact label="General formula" value={record.generic?.generalFormula} />
          <Facts label="Kind">{words(record.classKind)}</Facts>
          <LinkFact label="Parents" refs={record.parentIds.map((id) => ({ kind: 'class', id }))} />
          <LinkFact label="Examples" refs={record.exampleSpeciesIds.map((id) => ({ kind: 'species', id }))} />
          <NoteFact label="Description" source={record.description} />
        </FactList>
      </LevelSection>
      <LevelSection level={3} title="Detail">
        <FactList label="Class detail">
          <TextFact label="SMARTS" value={record.generic?.smarts} />
          <NoteFact label="R-group note" source={record.generic?.rGroupNote} />
          <TextFact label="Also called" value={record.names.aliases.join(', ')} />
        </FactList>
        <ClassLists record={record} />
      </LevelSection>
      <LevelSection level={4} title="Notes and sources">
        <FactList label="Class notes">
          <NoteFact label="Study notes" source={record.studyNotes} />
          <NoteFact label="Notes" source={record.notes} />
          <CitationsAndTags citations={record.citations} tags={record.tags} />
        </FactList>
        <Connections target={{ kind: 'class', id: record.id }} />
      </LevelSection>
    </>
  );
}

export function ReagentLevels(props: { readonly record: Reagent; readonly findings: readonly Finding[] }) {
  const { record } = props;
  return (
    <>
      <LevelSection level={2} title="Identity">
        <FactList label="Reagent identity">
          <TextFact label="Formula" value={record.formulaText} />
          <TextFact label="Families" value={record.families.map(words).join(', ')} />
          {record.speciesId === undefined ? null : (
            <Facts label="Species">
              <RecordLink kind="species" id={record.speciesId} />
            </Facts>
          )}
          <LinkFact label="Classes" refs={record.classIds.map((id) => ({ kind: 'class', id }))} />
          <NoteFact label="Description" source={record.description} />
        </FactList>
      </LevelSection>
      <LevelSection level={3} title="Composition and profiles">
        <FactList label="Reagent composition">
          {record.components.map((component, index) => (
            <Facts key={index} label={`Component (${words(component.role)})`}>
              <RecordLink kind={component.ref.kind} id={component.ref.id} />
              {component.amountText === undefined ? '' : `, ${component.amountText}`}
            </Facts>
          ))}
          {record.profiles.map((profile) => (
            <Facts key={profile.id} label={`Profile: ${profile.label}`}>
              {parameterPhrases(profile.parameters).join('; ')}
              {profile.aliases.length === 0 ? '' : ` (also: ${profile.aliases.join(', ')})`}
              <InlineNote label="Behaviour" source={profile.behaviour} />
            </Facts>
          ))}
        </FactList>
      </LevelSection>
      <LevelSection level={4} title="Notes and sources">
        <FactList label="Reagent notes">
          <NoteFact label="Study notes" source={record.studyNotes} />
          <NoteFact label="Notes" source={record.notes} />
          <CitationsAndTags citations={record.citations} tags={record.tags} />
        </FactList>
        <Connections target={{ kind: 'reagent', id: record.id }} />
      </LevelSection>
    </>
  );
}
