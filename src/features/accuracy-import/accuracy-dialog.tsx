/**
 * The content import's one dialog (step 4a): reading, then the preview (every problem, or every record that would be added or changed), then
 * what was done. While there is a problem there is no Import button: nothing is imported partly.
 */
import { Button, Dialog } from '@/ui/primitives';
import type { AccuracyCardChange, AccuracyIdMap, AccuracyLine, AccuracyPreview, AccuracyRow, AccuracyState } from './contracts';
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

const PARTS = [['written', 'Written'], ['moved', 'Moved'], ['copied', 'Copied'], ['deleted', 'Deleted'], ['handWork', 'By hand'], ['links', 'Text links']] as const;
const VERB: Record<AccuracyRow['change'], string> = { added: 'Added', changed: 'Changed', deleted: 'Deleted' };

function CardChanges(props: { readonly changes: readonly AccuracyCardChange[] }) {
  return (
    <>
      {props.changes.map((one) => (
        <section key={`${one.file} ${one.id}`} className={styles.section}>
          <h3 className={styles.heading}>
            {one.id} ({one.op})
          </h3>
          <ul className={styles.list} aria-label={`${one.id} (${one.op})`}>
            {PARTS.flatMap(([key, word]) => (one[key].length === 0 ? [] : [<li key={key}>{`${word}: ${one[key].join('; ')}`}</li>]))}
          </ul>
        </section>
      ))}
    </>
  );
}

const IdMap = (props: { readonly map: readonly AccuracyIdMap[] }) => <List title="Old card to new cards" items={props.map} line={(one) => `${one.old} → ${one.news.join(', ')}`} />;

function headline(preview: AccuracyPreview): string {
  if (preview.problems.length > 0) return `Nothing can be imported: ${plural(preview.problems.length, 'problem')} in ${plural(preview.files, 'file')}.`;
  if (preview.rows.length === 0) return 'These files hold nothing to import.';
  const count = (change: AccuracyRow['change']) => preview.rows.filter((row) => row.change === change).length;
  const [added, changed, deleted] = [count('added'), count('changed'), count('deleted')];
  if (deleted === 0) return `${plural(added, 'record')} would be added and ${changed} changed. Each will wait for review.`;
  return `${plural(added, 'record')} would be added, ${changed} changed and ${deleted} deleted. Each one added or changed will wait for review.`;
}

function Preview(props: { readonly preview: AccuracyPreview; readonly message: string | undefined; readonly reason: string | undefined }) {
  const { preview } = props;
  const weak = preview.examples.filter((example) => !example.qualifies);
  return (
    <>
      <p className={styles.headline}>{headline(preview)}</p>
      {props.reason === undefined ? null : <p role="alert">{props.reason}</p>}
      {props.message === undefined ? null : <p role="alert">{props.message}</p>}
      <List title="Problems" items={preview.problems} line={lineOf} />
      {preview.problems.length > 0 ? null : <CardChanges changes={preview.cardChanges ?? []} />}
      {preview.problems.length > 0 ? null : <IdMap map={preview.idMap ?? []} />}
      <List title="Would be added or changed" items={preview.problems.length > 0 ? [] : preview.rows} line={(row) => `${VERB[row.change]}: ${row.name} (${row.id}): ${row.detail}`} />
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
          <>
            <p role="status">
              Imported {plural(state.count, 'record')}. Each waits in the review queue. Undo removes all of it, until the page is reloaded.
            </p>
            <IdMap map={state.idMap ?? []} />
          </>
        ) : null}
        {state.phase === 'preview' ? <Preview preview={state.preview} message={state.message} reason={reason} /> : null}
      </div>
    </Dialog>
  );
}
