/**
 * The Storage page (step 9.9): what the browser says it holds, the picture files kept aside, and two clean-ups that each count first and then
 * ask by name. Nothing here runs by itself.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/ui/primitives';
import { Confirm, type Ask } from './confirm';
import { sizeWords, type Said, type StoragePorts, type StorageReport } from './maintenance-ports';
import styles from './diagnostics.module.css';

const files = (n: number): string => `${n} unused picture ${n === 1 ? 'file' : 'files'}`;

export function StorageView(props: { readonly ports: StoragePorts }) {
  const { ports } = props;
  const [report, setReport] = useState<StorageReport | 'reading' | 'none'>('reading');
  const [said, setSaid] = useState<Said | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask | undefined>(undefined);
  const why = busy ? 'Another action is running' : ports.blocked();

  const reload = useCallback(async () => {
    try {
      setReport((await ports.report()) ?? 'none');
    } catch {
      setSaid({ ok: false, message: 'The storage figures could not be read.' });
      setReport('none');
    }
  }, [ports]);
  useEffect(() => {
    void reload();
  }, [reload]);

  const run = (action: () => Promise<Said | undefined>): void => {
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

  const countUnused = (): void =>
    run(async () => {
      const counted = await ports.countUnused();
      if (!counted.ok) return counted;
      if (counted.sha256s.length === 0) return { ok: true, message: 'There are no unused picture files.' };
      const what = `${files(counted.sha256s.length)} (${sizeWords(counted.bytes)})`;
      setAsk({ title: 'Remove unused picture files?', words: `Remove ${what}? No record, snapshot, set-aside row or unfinished draft names them. This cannot be undone.`, action: 'Remove files', run: () => run(() => ports.removeUnused(counted.sha256s)) });
      return { ok: true, message: `Found ${what}.` };
    });

  if (report === 'reading') return <p className={styles.lead}>Reading the storage figures…</p>;
  if (report === 'none') return <p className={styles.lead}>{said?.message ?? 'Nothing is saved in this session.'}</p>;
  return (
    <section aria-label="Storage">
      {ports.blocked() === undefined ? null : <p className={styles.note} role="note">Nothing can be removed now: {ports.blocked()}</p>}
      <p role="status" aria-live="polite" className={styles.meta}>{said?.message ?? ''}</p>
      <p className={styles.state}>
        {report.usage === undefined ? 'The browser does not say how much is used.' : `Used: ${sizeWords(report.usage)}${report.quota === undefined ? '' : ` of about ${sizeWords(report.quota)} the browser allows`}.`}
      </p>
      <p className={styles.state}>{report.persistence}</p>
      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Picture files</h3>
        <p className={styles.meta}>A file stays behind when its picture is deleted. It is removed only here.</p>
        <Button {...(why === undefined ? {} : { unavailable: why })} onClick={countUnused}>
          Remove unused picture files
        </Button>
        {report.unverified.length === 0 ? null : (
          <>
            <p className={styles.meta}>{report.unverified.length} kept aside because they did not check out. They are not removed:</p>
            <ul className={styles.issues} aria-label="Files kept aside">
              {report.unverified.map((one) => (
                <li key={one.assetId}>{one.assetId}, {sizeWords(one.byteSize)}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Derived cache</h3>
        <p className={styles.meta}>Saved layouts and search work: {report.cache.rows} {report.cache.rows === 1 ? 'entry' : 'entries'}, {sizeWords(report.cache.bytes)}.</p>
        <Button
          {...(why !== undefined ? { unavailable: why } : report.cache.rows === 0 ? { unavailable: 'The cache is empty' } : {})}
          onClick={() => setAsk({ title: 'Clear the derived cache?', words: `Clear ${report.cache.rows} cache ${report.cache.rows === 1 ? 'entry' : 'entries'} (${sizeWords(report.cache.bytes)})? None of your data is in it. It is made again as you use the app.`, action: 'Clear cache', run: () => run(() => ports.clearCache()) })}
        >
          Clear derived cache
        </Button>
      </div>
      <Confirm ask={ask} onClose={() => setAsk(undefined)} />
    </section>
  );
}
