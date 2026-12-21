/**
 * The Snapshots page (step 9.9): every stored copy of the data with its reason, time, revision and size; make one, restore one, delete one.
 * The copies taken before an import, an update or a restore have no Delete. Restore and Delete ask first and say whether it can be undone.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/ui/primitives';
import { Confirm, type Ask } from './confirm';
import { isMandatory, sizeWords, type Said, type SnapshotEntry, type SnapshotPorts } from './maintenance-ports';
import styles from './diagnostics.module.css';

/** Shown at first; the rest behind one button, with the number said. */
const SHOWN = 100;

const REASONS: Readonly<Record<SnapshotEntry['reason'], string>> = {
  manual: 'Made by you',
  periodic: 'Automatic, while editing',
  pre_import: 'Before an import',
  pre_migration: 'Before the data was updated',
  pre_restore: 'Before a restore',
};

const whenWords = (iso: string): string => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

export function SnapshotsView(props: { readonly ports: SnapshotPorts }) {
  const { ports } = props;
  const [list, setList] = useState<readonly SnapshotEntry[] | 'reading' | 'none' | 'failed'>('reading');
  const [said, setSaid] = useState<Said | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask | undefined>(undefined);
  const [all, setAll] = useState(false);
  const why = busy ? 'Another action is running' : ports.blocked();

  const reload = useCallback(async () => {
    try {
      setList((await ports.list()) ?? 'none');
    } catch {
      setList('failed');
    }
  }, [ports]);
  useEffect(() => {
    void reload();
  }, [reload]);

  const run = (action: () => Promise<Said>): void => {
    setBusy(true);
    setSaid({ ok: true, message: 'Working…' });
    void action()
      .catch((error: unknown): Said => ({ ok: false, message: `It did not work: ${error instanceof Error ? error.message : String(error)}` }))
      .then(async (result) => {
        await reload();
        setSaid(result);
        setBusy(false);
      });
  };

  if (list === 'reading') return <p className={styles.lead}>Reading the snapshots…</p>;
  if (list === 'none') return <p className={styles.lead}>Nothing is saved in this session, so there are no snapshots.</p>;
  if (list === 'failed') return <p className={styles.lead} role="alert">The snapshots could not be read, so nothing is shown here. Reload the page and try again.</p>;
  const total = list.reduce((sum, one) => sum + one.byteSize, 0);
  return (
    <section aria-label="Snapshots">
      <p className={styles.lead}>A snapshot is a copy of the data at one moment. One is taken before every import and every restore.</p>
      {ports.blocked() === undefined ? null : <p className={styles.note} role="note">Snapshots cannot be changed now: {ports.blocked()}</p>}
      <p role="status" aria-live="polite" className={styles.meta}>
        {list.length === 0 ? 'There are no snapshots yet.' : `${list.length} ${list.length === 1 ? 'snapshot' : 'snapshots'}, ${sizeWords(total)} together.`}
        {said === undefined ? '' : ` ${said.message}`}
      </p>
      <Button variant="primary" {...(why === undefined ? {} : { unavailable: why })} onClick={() => run(() => ports.create())}>
        Take a snapshot now
      </Button>
      <ul className={styles.list} aria-label="Stored snapshots">
        {(all ? list : list.slice(0, SHOWN)).map((one) => {
          const name = `${REASONS[one.reason]}, ${whenWords(one.createdAt)}`;
          return (
            <li key={one.id} className={styles.card} aria-label={name}>
              <h3 className={styles.cardTitle}>{name}</h3>
              <p className={styles.meta}>Revision {one.revision} · {sizeWords(one.byteSize)}</p>
              {isMandatory(one.reason) ? <p className={styles.meta}>Kept: a copy taken before a change like this is never deleted.</p> : null}
              <div className={styles.actions}>
                <Button
                  {...(why === undefined ? {} : { unavailable: why })}
                  onClick={() => setAsk({ title: 'Restore this snapshot?', words: `Restore "${name}"? The data now is replaced by it. A snapshot of the data now is taken first, so you can restore that one to come back. Undo and redo history is cleared.`, action: 'Restore snapshot', run: () => run(() => ports.restore(one.id)) })}
                >
                  Restore
                </Button>
                {isMandatory(one.reason) ? null : (
                  <Button
                    {...(why === undefined ? {} : { unavailable: why })}
                    onClick={() => setAsk({ title: 'Delete this snapshot?', words: `Delete "${name}" (${sizeWords(one.byteSize)})? This cannot be undone.`, action: 'Delete snapshot', run: () => run(() => ports.remove(one.id)) })}
                  >
                    Delete
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {all || list.length <= SHOWN ? null : <Button onClick={() => setAll(true)}>Show all {list.length} snapshots</Button>}
      <Confirm ask={ask} onClose={() => setAsk(undefined)} />
    </section>
  );
}
