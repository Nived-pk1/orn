/**
 * The reaction form (step 6.3a decision D1; conditions and variants step 6.4a): Identity, Participants, Stages (with their conditions), Condition variants, Outcomes, Review, and the read-only summaries of what
 * this editor does not edit yet. Collapsible and keyboard-navigable (SectionFrame); a phone starts with the long sections closed.
 */
import { ReactionIdentitySection } from './reaction-identity';
import { ParticipantsSection } from './reaction-participants';
import { StagesSection } from './reaction-stages';
import { MechanismLinksSection } from './reaction-mechanism-links';
import type { MechanismLinksPort } from './mechanism-contracts';
import { OutcomesSection } from './reaction-outcomes';
import { VariantsSection } from './reaction-variants';
import { ReactionLinksSection } from './reaction-links';
import { LimitsSection } from './limits-section';
import type { StructurePort } from './structure-contracts';
import { ClassificationSection } from './classification-section';
import { SharedFieldsSection } from './shared-bundle';
import type { RecordPickerPort } from './record-picker-contracts';
import { PicturesFrame } from './pictures-frame';
import { SectionFrame } from './section-frame';
import type { SectionProps } from './section-props';
import { ReviewSection } from './species-sections';
import styles from './editor.module.css';

export interface ReactionFormProps extends SectionProps {
  readonly picker?: RecordPickerPort;
  readonly newId: (prefix: string) => string;
  readonly links?: MechanismLinksPort | undefined;
  /** The SMARTS check of a limit's pattern; absent: not checked. */
  readonly structure?: StructurePort | undefined;
  readonly timers: { after(ms: number, run: () => void): () => void };
}

export function ReactionForm(props: ReactionFormProps) {
  const open = props.phone !== true;
  const unavailable = props.unavailable === undefined ? {} : { unavailable: props.unavailable };
  const common = { draft: props.draft, onEdit: props.onEdit, ...(props.invalid === undefined ? {} : { invalid: props.invalid }), ...unavailable, ...(props.phone === undefined ? {} : { phone: props.phone }) };
  const picker = props.picker === undefined ? {} : { picker: props.picker };
  return (
    <div className={styles.sections} data-editor-sections="">
      <SectionFrame id="identity" title="Identity">
        <ReactionIdentitySection {...common} {...picker} />
      </SectionFrame>
      <PicturesFrame kind="reaction" form={props} />
      <SectionFrame id="participants" title="Participants">
        <ParticipantsSection {...common} {...picker} newId={props.newId} />
      </SectionFrame>
      <SectionFrame id="stages" title="Stages">
        <StagesSection {...common} {...picker} newId={props.newId} />
      </SectionFrame>
      <SectionFrame id="variants" title="Condition variants" initiallyOpen={open}>
        <VariantsSection {...common} {...picker} newId={props.newId} />
      </SectionFrame>
      <SectionFrame id="outcomes" title="Outcomes" initiallyOpen={open}>
        <OutcomesSection {...common} {...picker} links={props.links} newId={props.newId} />
      </SectionFrame>
      <SectionFrame id="limits" title="Limits and carbon change" initiallyOpen={false}>
        <LimitsSection {...common} {...picker} newId={props.newId} structure={props.structure} timers={props.timers} />
      </SectionFrame>
      <SectionFrame id="mechanism-links" title="Mechanism links" initiallyOpen={open}>
        <MechanismLinksSection {...common} {...picker} />
      </SectionFrame>
      <SectionFrame id="classification" title="Classification" initiallyOpen={false}>
        <ClassificationSection {...common} field="reactionTypes" label="Reaction types" findLabel="Find a reaction type by name" picker={props.picker} />
        <ClassificationSection {...common} field="mechanismClasses" label="Mechanism classes" findLabel="Find a mechanism class by name" picker={props.picker} />
      </SectionFrame>
      <SectionFrame id="links" title="Links and reversibility" initiallyOpen={false}>
        <ReactionLinksSection {...common} {...picker} />
      </SectionFrame>
      <SectionFrame id="review" title="Review" initiallyOpen={open}>
        <ReviewSection {...common} />
      </SectionFrame>
      <SectionFrame id="shared" title="Notes, tags and citations" initiallyOpen={false}>
        <SharedFieldsSection {...common} notes={['limitations', 'studyNotes', 'notes']} concepts links={props.links} {...picker} />
      </SectionFrame>
    </div>
  );
}
