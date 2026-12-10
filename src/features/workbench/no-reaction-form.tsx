/**
 * The "does not react" editor (step 4c): a substance, a reagent, the condition, the reason and the source. The definition is on the form, because
 * a fact says NOTHING happens; anything else belongs in a limit. The "possible contradiction" shown here is the content importer's. No chemistry.
 */
import { useMemo } from 'react';
import { refField, setRef } from './curriculum-model';
import { RecordList, RecordPicker } from './record-picker';
import type { PickKind, RecordPickerPort } from './record-picker-contracts';
import { SectionFrame } from './section-frame';
import type { SectionProps } from './section-props';
import { setTextField, textOf } from './shared-model';
import { CitationsSection, TagsSection } from './shared-sections';
import { ReviewSection } from './species-sections';
import styles from './editor.module.css';

export interface NoReactionFormProps extends SectionProps {
  readonly picker?: RecordPickerPort | undefined;
}

export const FACT_DEFINITION = 'Nothing happens under that condition; if something else happens, write a limit instead.';

function EndField(props: NoReactionFormProps & { readonly field: 'reactant' | 'reagent'; readonly label: string; readonly find: string; readonly results: string; readonly kinds: readonly PickKind[] }) {
  const { field, picker, unavailable } = props;
  const chosen = refField(props.draft, field);
  return (
    <div className={styles.field} data-field-path={field} aria-invalid={props.invalid?.has(field) === true ? true : undefined}>
      <h4>{props.label}</h4>
      {chosen === undefined ? (
        <RecordPicker id={`fact-${field}`} label={props.find} kinds={props.kinds} port={picker} noun="substance" resultsLabel={props.results} unavailable={unavailable} isListed={() => false} onPick={(choice) => props.onEdit(setRef(field, { kind: choice.kind, id: choice.id }))} />
      ) : (
        <RecordList label={props.label} fieldPath={field} items={[{ kind: chosen.kind as PickKind, id: chosen.id }]} port={picker} unavailable={unavailable} onRemove={() => props.onEdit(setRef(field, undefined))} />
      )}
    </div>
  );
}

function TextRow(props: SectionProps & { readonly field: 'condition' | 'reason'; readonly label: string }) {
  const { field } = props;
  return (
    <div className={styles.field}>
      <label htmlFor={`fact-${field}`}>{props.label}</label>
      <textarea id={`fact-${field}`} rows={field === 'reason' ? 4 : 2} value={textOf(props.draft, field)} readOnly={props.unavailable !== undefined} data-field-path={field} aria-invalid={props.invalid?.has(field) === true ? true : undefined} onChange={(event) => props.onEdit(setTextField(field, event.target.value), field)} />
    </div>
  );
}

export function NoReactionForm(props: NoReactionFormProps) {
  const open = props.phone !== true;
  const common = { draft: props.draft, onEdit: props.onEdit, ...(props.invalid === undefined ? {} : { invalid: props.invalid }), ...(props.unavailable === undefined ? {} : { unavailable: props.unavailable }), ...(props.phone === undefined ? {} : { phone: props.phone }) };
  const { picker } = props;
  const reactant = refField(props.draft, 'reactant');
  const reagent = refField(props.draft, 'reagent');
  // asked again only when the pair changes, not on each letter of the reason
  const warnings = useMemo(
    () => picker?.factWarnings?.(props.draft) ?? [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [picker, reactant?.id, reagent?.id],
  );
  return (
    <div className={styles.sections} data-editor-sections="">
      <p className={styles.hint}>{FACT_DEFINITION}</p>
      <SectionFrame id="identity" title="What does not react">
        <EndField {...common} picker={picker} field="reactant" label="Substance that does not react" find="Find the substance that does not react" results="Substances found" kinds={['species', 'class']} />
        <EndField {...common} picker={picker} field="reagent" label="Reagent" find="Find the reagent" results="Reagents found" kinds={['reagent', 'species', 'class']} />
        {warnings.map((warning) => (
          <p key={warning} role="alert" className={styles.notice}>
            {warning}
          </p>
        ))}
        <TextRow {...common} field="condition" label="Condition" />
        <TextRow {...common} field="reason" label="Reason (shown to the student)" />
      </SectionFrame>
      <SectionFrame id="source" title="Source and tags">
        <CitationsSection {...common} picker={picker} label="Source" />
        <TagsSection {...common} />
      </SectionFrame>
      <SectionFrame id="review" title="Review" initiallyOpen={open}>
        <ReviewSection {...common} />
      </SectionFrame>
    </div>
  );
}
