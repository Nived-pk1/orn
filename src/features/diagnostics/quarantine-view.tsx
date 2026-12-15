/**
 * The Quarantine page (step 9.8): every row that did not fit this version, with its issues and its raw value (at most 64 KB shown), "Export row"
 * for everyone, "Restore" and "Remove" in Studio only. Each action says what happened, in words; the actions themselves (and every rule about
 * when they may run) are `quarantine-actions`. A button that cannot run says why (Button `unavailable`). The page holds no chemistry.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button, Dialog } from '@/ui/primitives';
import type { QuarantineEntry } from './contracts';
import type { ActionResult, QuarantineActions, RowView } from './quarantine-actions';
import { TRUNCATED_WORDS } from './quarantine-actions';
import styles from './diagnostics.module.css';

/** The raw value is shown up to this many characters of its JSON text (PERSISTENCE §7); the export always holds the whole row. */
export const RAW_SHOWN_CHARS = 64 * 1024;

const number = (n: number): string => n.toLocaleString('en-US');
const isBag = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function textOf(value: unknown, spaces?: number): string {
  try {
    return JSON.stringify(value, null, spaces) ?? String(value);
  } catch {
    return String(value); // a value that is not plain JSON is shown as text, never dropped
  }
}

/** What the row is about: its kind and ID when the raw value has them. */
export function titleOf(entry: QuarantineEntry): { readonly name: string; readonly kind: string | undefined; readonly id: string | undefined } {
  const kind = isBag(entry.raw) && typeof entry.raw.kind === 'string' ? entry.raw.kind : entry.claimedKind;
  const id = isBag(entry.raw) && typeof entry.raw.id === 'string' ? entry.raw.id : undefined;
  return { kind, id, name: id === undefined ? `${entry.source === 'import' ? 'Import' : 'Stored'} row ${entry.id}` : `${kind ?? 'record'} ${id}` };
}

/** The file Export row writes: the whole row, exactly as stored, with a note when the copy is cut off. */
export function exportOf(entry: QuarantineEntry): { readonly name: string; readonly text: string } {
  const safe = entry.id.replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 80);
  const note = entry.rawTruncated === undefined ? undefined : `This copy is cut off: it holds the first characters of a value that was ${number(entry.rawTruncated.originalChars)} characters long. The original file is needed for the whole record.`;
  return { name: `quarantine-${safe}.json`, text: textOf({ format: 'orn.quarantine-row', ...(note === undefined ? {} : { note }), row: entry }, 2) };
}

const STATE_WORDS = (state: RowView['state']): string => {
  switch (state.kind) {
    case 'restorable':
      return 'Can be restored now: it passes the checks today.';
    case 'already_in_data':
      return 'This record is already in your data. Restoring would overwrite it, so Restore is off; export the row or remove it.';
    case 'invalid':
      return `Still invalid: ${state.issues.join('; ')}`;
    case 'truncated':
      return `${TRUNCATED_WORDS} (The copy is cut off.)`;
    case 'unreadable':
      return `Cannot be restored: ${state.message}.`;
  }
};

function Raw(props: { readonly entry: QuarantineEntry }) {
  const [open, setOpen] = useState(false);
  const full = open ? textOf(props.entry.raw, 2) : '';
  return (
    <div>
      <Button variant="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
        Raw value
      </Button>
      {open ? (
        <>
          {full.length > RAW_SHOWN_CHARS ? <p className={styles.meta}>Showing the first {number(RAW_SHOWN_CHARS)} characters of {number(full.length)}. Export row saves all of it.</p> : null}
          <pre className={styles.raw} data-testid="raw-value" tabIndex={0}>{full.slice(0, RAW_SHOWN_CHARS)}</pre>
        </>
      ) : null}
    </div>
  );
}

export function QuarantineView(props: { readonly actions: QuarantineActions; readonly exportRow: (fileName: string, text: string) => void; /** The app's Undo (the same as Ctrl+Z); after it the row is put back. */ readonly undo: () => void }) {
  const { actions } = props;
  const [rows, setRows] = useState<readonly RowView[] | undefined>(undefined);
  const [said, setSaid] = useState<ActionResult | undefined>(undefined);
  const [undoable, setUndoable] = useState(false);
  const [ask, setAsk] = useState<QuarantineEntry | undefined>(undefined);
  const why = actions.why();

  const reload = useCallback(async () => {
    await actions.settled();
    setRows(await actions.entries());
  }, [actions]);
  useEffect(() => {
    void reload();
  }, [reload]);

  const finish = async (result: ActionResult, restored: boolean): Promise<void> => {
    setSaid(result);
    setUndoable(restored && result.ok);
    await reload();
  };

  if (rows === undefined) return <p className={styles.lead}>Reading the quarantine…</p>;
  return (
    <section aria-label="Quarantine">
      <p className={styles.lead}>Records that did not fit this version of the app are set aside here. Nothing was deleted: each row keeps the value exactly as it was stored.</p>
      {why === undefined || !actions.canChange ? null : <p className={styles.note} role="note">Restore and Remove are off: {why}</p>}
      <p role="status" aria-live="polite" className={styles.meta}>
        {rows.length === 0 ? 'Nothing is set aside.' : `${rows.length} ${rows.length === 1 ? 'row is' : 'rows are'} set aside.`}
        {said === undefined ? '' : ` ${said.message}`}
      </p>
      {undoable ? (
        <Button
          onClick={() => {
            props.undo();
            setUndoable(false);
            setSaid({ ok: true, message: 'Undone: the row is back in the quarantine.' });
            void reload();
          }}
        >
          Undo
        </Button>
      ) : null}
      <ul className={styles.list} aria-label="Set aside rows">
        {rows.map(({ entry, state }) => {
          const title = titleOf(entry);
          return (
            <li key={entry.id} className={styles.card} aria-label={title.name}>
              <h3 className={styles.cardTitle}>{title.name}</h3>
              <p className={styles.meta}>{entry.source === 'import' ? 'Set aside by an import' : 'Set aside when the app opened'} · {entry.createdAt.slice(0, 10)}</p>
              <p className={styles.state}>{STATE_WORDS(state)}</p>
              {entry.rawTruncated === undefined ? null : <p className={styles.meta}>This copy is cut off ({number(entry.rawTruncated.originalChars)} characters in the original). Export saves the cut-off copy as it is.</p>}
              <ul className={styles.issues} aria-label="Issues">
                {entry.issues.map((issue, at) => (
                  <li key={at}>{issue}</li>
                ))}
              </ul>
              <Raw entry={entry} />
              <div className={styles.actions}>
                <Button
                  onClick={() => {
                    const out = exportOf(entry);
                    props.exportRow(out.name, out.text);
                  }}
                >
                  Export row
                </Button>
                {actions.canChange ? (
                  <>
                    <Button
                      variant="primary"
                      {...(why !== undefined ? { unavailable: why } : state.kind === 'restorable' ? {} : { unavailable: state.kind === 'invalid' ? 'It is still invalid' : state.kind === 'already_in_data' ? 'It is already in your data' : state.kind === 'truncated' ? TRUNCATED_WORDS : 'It cannot be read as a record' })}
                      onClick={() => void actions.restore(entry.id).then((result) => finish(result, true))}
                    >
                      Restore
                    </Button>
                    <Button {...(why === undefined ? {} : { unavailable: why })} onClick={() => setAsk(entry)}>
                      Remove
                    </Button>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <Dialog
        open={ask !== undefined}
        onClose={() => setAsk(undefined)}
        title="Remove this row?"
        footer={
          <>
            <Button onClick={() => setAsk(undefined)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const target = ask;
                setAsk(undefined);
                if (target !== undefined) void actions.remove(target.id).then((result) => finish(result, false));
              }}
            >
              Remove row
            </Button>
          </>
        }
      >
        {ask === undefined ? null : (
          <p>
            Remove the quarantine row for {titleOf(ask).name}? This deletes the stored copy of the value. Export it first if you may need it; Undo does not bring a removed row back.
          </p>
        )}
      </Dialog>
    </section>
  );
}
