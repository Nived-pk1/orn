/**
 * The reaction editor's "Limits and carbon change" section (step 4c): one line per limit, at most one open, and below them the carbon change's
 * own small form. A limit belongs to a general reaction only. The warnings shown here are the content importer's. No chemistry here: the family
 * and the other card come from the pickers, and the chemistry engine answers whether a pattern can be read.
 */
import { useState } from 'react';
import { repeatsOwnCondition } from '@/core/editing/limit-warnings';
import { LIMIT_EFFECTS, MAX_REACTION_LIMITS } from '@/core/schema/applicability';
import { Button } from '@/ui/primitives';
import { CarbonSection } from './carbon-section';
import { SmartsNote, useSmartsCheck } from './class-generic';
import {
  addLimit,
  EFFECT_WORDS,
  limitsViewOf,
  reactantsOf,
  removeLimit,
  setCondition,
  setEffect,
  setInstead,
  setLimitParticipant,
  setMatch,
  setNote,
  setSmarts,
  setWhenClass,
  setWhenKind,
  type LimitView,
} from './limits-model';
import { choiceLine, RecordList, RecordPicker } from './record-picker';
import type { RecordPickerPort } from './record-picker-contracts';
import type { SectionProps } from './section-props';
import { CitationsSection } from './shared-sections';
import type { StructurePort } from './structure-contracts';
import styles from './editor.module.css';

export interface LimitsSectionProps extends SectionProps {
  readonly picker?: RecordPickerPort | undefined;
  readonly newId: (prefix: string) => string;
  readonly structure: StructurePort | undefined;
  readonly timers: { after(ms: number, run: () => void): () => void };
}

const bad = (props: SectionProps, path: string): true | undefined => (props.invalid?.has(path) === true ? true : undefined);

/** The substance of a reactant, in words. */
export function substanceWords(picker: RecordPickerPort | undefined, ref: { readonly kind: string; readonly id: string } | undefined): string {
  if (ref === undefined || ref.id === '') return 'No substance';
  return picker?.describe(ref.kind as 'species', ref.id)?.name ?? ref.id;
}

function WhenFields(props: LimitsSectionProps & { readonly limit: LimitView; readonly index: number }) {
  const { limit, index, picker, unavailable } = props;
  const at = `applicability.limits[${index}].when`;
  const locked = unavailable !== undefined;
  const smarts = useSmartsCheck(limit.whenKind === 'pattern' ? limit.smarts : '', props.structure, props.timers);
  return (
    <div data-field-path={at}>
      <div className={styles.field}>
        <label htmlFor="limit-when">When</label>
        <select id="limit-when" value={limit.whenKind} disabled={locked} onChange={(event) => props.onEdit(setWhenKind(index, event.target.value))}>
          <option value="family">The compound is in a family</option>
          <option value="pattern">The structure has a pattern</option>
        </select>
      </div>
      {limit.whenKind === 'family' ? (
        limit.classId === undefined ? (
          <>
            <p className={styles.hint}>Choose a family.</p>
            <RecordPicker id="limit-family" label="Find a family by name" kinds={['class']} port={picker} noun="family" resultsLabel="Families found" unavailable={unavailable} isListed={() => false} onPick={(choice) => props.onEdit(setWhenClass(index, choice.id))} />
          </>
        ) : (
          <RecordList label="Family of the limit" fieldPath={`${at}.classId`} items={[{ kind: 'class', id: limit.classId }]} port={picker} unavailable={unavailable} onRemove={() => props.onEdit(setWhenClass(index, undefined))} />
        )
      ) : (
        <>
          <div className={styles.field}>
            <label htmlFor="limit-smarts">Pattern (SMARTS)</label>
            <input id="limit-smarts" type="text" value={limit.smarts} readOnly={locked} autoComplete="off" spellCheck={false} data-field-path={`${at}.smarts`} aria-invalid={bad(props, `${at}.smarts`) ?? (smarts.state === 'invalid' ? true : undefined)} onChange={(event) => props.onEdit(setSmarts(index, event.target.value), `${at}.smarts`)} />
            <SmartsNote state={smarts} />
          </div>
          <div className={styles.field}>
            <label htmlFor="limit-match">The pattern is</label>
            <select id="limit-match" value={limit.match} disabled={locked} onChange={(event) => props.onEdit(setMatch(index, event.target.value))}>
              <option value="present">present</option>
              <option value="absent">absent</option>
            </select>
          </div>
        </>
      )}
    </div>
  );
}

function LimitFields(props: LimitsSectionProps & { readonly limit: LimitView; readonly index: number }) {
  const { limit, index, picker, unavailable } = props;
  const at = `applicability.limits[${index}]`;
  const locked = unavailable !== undefined;
  const reactants = reactantsOf(props.draft);
  const stray = !reactants.some((r) => r.id === limit.participantId);
  return (
    <div className={styles.field}>
      <div className={styles.field}>
        <label htmlFor="limit-participant">Reactant of the limit</label>
        <select id="limit-participant" value={limit.participantId} disabled={locked} data-field-path={`${at}.participantId`} aria-invalid={bad(props, `${at}.participantId`)} onChange={(event) => props.onEdit(setLimitParticipant(index, event.target.value))}>
          {stray ? <option value={limit.participantId}>Not a reactant of this reaction</option> : null}
          {reactants.map((r) => (
            <option key={r.id} value={r.id}>
              {substanceWords(picker, r.ref)}
            </option>
          ))}
        </select>
        {stray ? <p role="alert" className={styles.notice}>This limit is not about a reactant of this reaction. Choose one.</p> : null}
      </div>
      <WhenFields {...props} />
      <div className={styles.field}>
        <label htmlFor="limit-effect">Effect</label>
        <select id="limit-effect" value={limit.effect} disabled={locked} data-field-path={`${at}.effect`} onChange={(event) => props.onEdit(setEffect(index, event.target.value))}>
          {LIMIT_EFFECTS.map((effect) => (
            <option key={effect} value={effect}>
              {EFFECT_WORDS[effect]}
            </option>
          ))}
        </select>
      </div>
      {limit.effect !== 'other_reaction' ? null : (
        <div data-field-path={`${at}.insteadReactionId`}>
          {limit.insteadReactionId === undefined ? (
            <RecordPicker id="limit-instead" label="Find the other card by name" kinds={['reaction']} port={picker} noun="card" resultsLabel="Cards found" unavailable={unavailable} isListed={() => false} onPick={(choice) => props.onEdit(setInstead(index, choice.id))} />
          ) : (
            <RecordList label="Other card" fieldPath={`${at}.insteadReactionId`} items={[{ kind: 'reaction', id: limit.insteadReactionId }]} port={picker} unavailable={unavailable} onRemove={() => props.onEdit(setInstead(index, ''))} />
          )}
        </div>
      )}
      <div className={styles.field}>
        <label htmlFor="limit-condition">Condition (leave empty for a hard rule)</label>
        <input id="limit-condition" type="text" value={limit.condition} readOnly={locked} autoComplete="off" data-field-path={`${at}.condition`} aria-invalid={bad(props, `${at}.condition`)} onChange={(event) => props.onEdit(setCondition(index, event.target.value), `${at}.condition`)} />
        <p className={styles.hint}>
          <strong>{limit.condition === '' ? 'Hard rule' : 'Warning only'}</strong>
          {limit.condition === '' ? ': routes that need this compound are left out.' : ': the app cannot judge a condition, so the route stays and says it.'}
        </p>
        {repeatsOwnCondition(props.draft, limit.condition) ? <p role="alert" className={styles.notice}>This condition repeats the card’s own condition, so it says nothing about the compound. State what is true of the compound, or leave it empty.</p> : null}
      </div>
      <div className={styles.field}>
        <label htmlFor="limit-note">Note (the reason, shown to the student)</label>
        <textarea id="limit-note" rows={3} value={limit.note} readOnly={locked} data-field-path={`${at}.note`} aria-invalid={bad(props, `${at}.note`)} onChange={(event) => props.onEdit(setNote(index, event.target.value), `${at}.note`)} />
      </div>
      <CitationsSection draft={props.draft} onEdit={props.onEdit} picker={picker} path={`applicability.limits.${index}.source`} label="Source" {...(props.invalid === undefined ? {} : { invalid: props.invalid })} {...(unavailable === undefined ? {} : { unavailable })} {...(props.phone === undefined ? {} : { phone: props.phone })} />
    </div>
  );
}

export function LimitsSection(props: LimitsSectionProps) {
  const limits = limitsViewOf(props.draft);
  const reactants = reactantsOf(props.draft);
  const specific = (props.draft as { scope?: unknown } | null)?.scope === 'specific';
  const locked = props.unavailable;
  const [openAt, setOpenAt] = useState<number | null>(null);
  const summary = (limit: LimitView): string => {
    const who = substanceWords(props.picker, reactants.find((r) => r.id === limit.participantId)?.ref);
    const when = limit.whenKind === 'pattern' ? `pattern ${limit.smarts || '(none)'} ${limit.match}` : limit.classId === undefined ? 'no family chosen' : choiceLine(props.picker?.describe('class', limit.classId), limit.classId);
    return `${who} · ${when} · ${EFFECT_WORDS[limit.effect as keyof typeof EFFECT_WORDS] ?? limit.effect} · ${limit.condition === '' ? 'hard rule' : 'warning only'}`;
  };
  return (
    <div>
      <h4>Limits</h4>
      {specific ? <p className={styles.hint}>Limits belong to a general reaction only.</p> : null}
      {limits.length === 0 ? <p className={styles.hint}>None.</p> : null}
      <ul className={styles.list} aria-label="Limits" data-field-path="applicability">
        {limits.map((limit, index) => (
          <li key={limit.id || index}>
            <div className={props.phone === true ? `${styles.row} ${styles.rowPhone}` : styles.row}>
              <span>{summary(limit)}</span>
              <Button aria-label={`Edit limit ${index + 1}`} aria-expanded={openAt === index} data-open-row="" data-field-path={`applicability.limits[${index}]`} onClick={() => setOpenAt(openAt === index ? null : index)}>
                Edit
              </Button>
              <Button aria-label={`Remove limit ${index + 1}`} {...(locked === undefined ? { onClick: () => { setOpenAt(null); props.onEdit(removeLimit(index)); } } : { unavailable: locked })}>
                Remove
              </Button>
            </div>
            {openAt !== index ? null : <LimitFields {...props} limit={limit} index={index} />}
          </li>
        ))}
      </ul>
      {specific ? null : (
        <Button
          {...(locked !== undefined
            ? { unavailable: locked }
            : reactants.length === 0
              ? { unavailable: 'add a reactant first' }
              : limits.length >= MAX_REACTION_LIMITS
                ? { unavailable: `at most ${MAX_REACTION_LIMITS} limits` }
                : { onClick: () => { props.onEdit(addLimit(props.newId('lim'), reactants[0]?.id ?? '')); setOpenAt(limits.length); } })}
        >
          Add a limit
        </Button>
      )}
      <CarbonSection {...props} />
    </div>
  );
}
