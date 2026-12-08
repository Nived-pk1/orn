/**
 * The content import's one dialog (step 4a): reading, then the preview (every problem, or every record that would be added or changed), then
 * what was done. While there is a problem there is no Import button: nothing is imported partly.
 */
import { Button, Dialog } from '@/ui/primitives';
import type { AccuracyLine, AccuracyPreview, AccuracyState } from './contracts';
import styles from './accuracy.module.css';

/** The most lines one list renders; the rest is counted, never dropped in silence. */
const MAX_LINES = 1000;

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

function List<T>(props: { readonly title: string; readonly items: readonly T[]; readonly line: (item: T) => string }) {
  if (props.items.length === 0) return null;
  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>
        {props.title} ({props.items.length})
      </h3>
      <ul className={styles.list} aria-label={props.title}>
        {props.items.slice(0, MAX_LINES).map((item, index) => (
          <li key={index}>{props.line(item)}</li>
        ))}
      </ul>
      {props.items.length > MAX_LINES ? <p>and {props.items.length - MAX_LINES} more: run npm run content:check for the whole list.</p> : null}
    </section>
  );
}

const lineOf = (one: AccuracyLine): string => `${one.file}: ${one.id}: ${one.message}`;

function Preview(props: { readonly preview: AccuracyPreview; readonly message: string | undefined; readonly reason: string | undefined }) {
  const { preview } = props;
  const added = preview.rows.filter((row) => row.change === 'added').length;
  const weak = preview.examples.filter((example) => !example.qualifies);
  return (
    <>
      <p className={styles.headline}>
        {preview.problems.length > 0
          ? `Nothing can be imported: ${plural(preview.problems.length, 'problem')} in ${plural(preview.files, 'file')}.`
          : preview.rows.length === 0
            ? 'These files hold nothing to import.'
            : `${plural(added, 'record')} would be added and ${preview.rows.length - added} changed. Each will wait for review.`}
      </p>
      {props.reason === undefined ? null : <p role="alert">{props.reason}</p>}
      {props.message === undefined ? null : <p role="alert">{props.message}</p>}
      <List title="Problems" items={preview.problems} line={lineOf} />
      <List title="Would be added or changed" items={preview.problems.length > 0 ? [] : preview.rows} line={(row) => `${row.change === 'added' ? 'Added' : 'Changed'}: ${row.name} (${row.id}): ${row.detail}`} />
      <List title="Warnings" items={preview.warnings} line={lineOf} />
      <List title="Examples that cannot count against a wrong product" items={weak} line={(example) => `${example.name} (${example.id}): ${example.why}`} />
      <List title="Files left out" items={preview.leftOut} line={(one) => `${one.file}: ${one.why}`} />
      {preview.conditional === 0 ? null : <p>{plural(preview.conditional, 'limit')} with a condition: they warn and never hide a route.</p>}
    </>
  );
}

export function AccuracyDialog(props: { readonly state: AccuracyState; /** Why importing is unavailable in this tab. */ readonly reason: string | undefined; readonly onImport: () => void; readonly onClose: () => void }) {
  const { state, reason } = props;
  const ready = state.phase === 'preview' && state.preview.problems.length === 0 && state.preview.rows.length > 0 && reason === undefined;
  return (
    <Dialog
      open
      onClose={props.onClose}
      title="Import content (accuracy)"
      size="wide"
      footer={
        <>
          <Button onClick={props.onClose}>{state.phase === 'preview' ? 'Cancel' : 'Close'}</Button>
          {ready ? (
            <Button variant="primary" onClick={props.onImport}>
              Import {plural(state.preview.rows.length, 'record')}
            </Button>
          ) : null}
        </>
      }
    >
      <div className={styles.body}>
        {state.phase === 'reading' ? <p role="status">Checking the files. Nothing has been changed.</p> : null}
        {state.phase === 'failed' ? <p role="alert">{state.message}</p> : null}
        {state.phase === 'done' ? (
          <p role="status">
            Imported {plural(state.count, 'record')}. Each waits in the review queue. Undo removes all of it, until the page is reloaded.
          </p>
        ) : null}
        {state.phase === 'preview' ? <Preview preview={state.preview} message={state.message} reason={reason} /> : null}
      </div>
    </Dialog>
  );
}
