/**
 * The reagent editor's "Does not react" list (step 4c): the facts that name this reagent, and the way to write a new one with the reagent filled
 * in. A new reagent has to be saved first. No chemistry here.
 */
import type { RecordKind } from '@/core/schema';
import { Button } from '@/ui/primitives';
import type { RecordPickerPort } from './record-picker-contracts';
import styles from './editor.module.css';

export interface ReagentFactsProps {
  readonly draft: unknown;
  readonly saved: boolean;
  readonly picker: RecordPickerPort | undefined;
  readonly startNew: ((kind: RecordKind, seed: Readonly<Record<string, unknown>>) => void) | undefined;
}

export function ReagentFactsSection(props: ReagentFactsProps) {
  const id = (props.draft as { id?: unknown } | null)?.id;
  const reagentId = typeof id === 'string' ? id : '';
  const lines = props.picker?.factsOfReagent?.(reagentId) ?? [];
  const { startNew } = props;
  return (
    <div>
      {lines.length === 0 ? <p className={styles.hint}>No does-not-react fact names this reagent.</p> : null}
      <ul aria-label="Does not react">
        {lines.map((line) => (
          <li key={line.id}>{line.words}</li>
        ))}
      </ul>
      <Button {...(startNew === undefined ? { unavailable: 'not available here' } : !props.saved ? { unavailable: 'save the reagent first' } : { onClick: () => startNew('no_reaction_fact', { reagent: { kind: 'reagent', id: reagentId } }) })}>
        New does-not-react fact
      </Button>
    </div>
  );
}
