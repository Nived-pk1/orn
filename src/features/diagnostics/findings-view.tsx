/**
 * The Findings page (Studio only, step 9.8): the stored L1-L4 findings with counts by severity, rule and record kind, filters, and a button that
 * opens the record in the inspector; the accuracy checks (the content checker's warnings that already exist in src, with what was left out in
 * words); and the layout notices. Findings are derived and never copied here (CLAUDE.md §1.1). Marking verified is the review queue's job.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { nameOfRef } from '@/core/editing';
import type { RecordRef } from '@/core/schema';
import type { Severity, ValidationLevel } from '@/core/validation/contracts';
import { Button } from '@/ui/primitives';
import { CHECK_WORDS, contentChecks, type ContentChecks } from './content-checks';
import type { FindingsPorts } from './contracts';
import { LEVEL_WORDS, listed, SEVERITY_WORDS, summarize, type FindingFilter } from './findings-model';
import styles from './diagnostics.module.css';

/** The most findings drawn at once; more is said, never cut silently. */
export const MAX_FINDINGS_LISTED = 200;

const num = (value: string): number | undefined => (value === '' ? undefined : Number(value));

function Counts(props: { readonly label: string; readonly items: readonly { readonly key: string; readonly count: number }[]; readonly word?: (key: string) => string }) {
  return (
    <ul className={styles.counts} aria-label={props.label}>
      {props.items.map((item) => (
        <li key={item.key}>{props.word?.(item.key) ?? item.key}: {item.count}</li>
      ))}
    </ul>
  );
}

export function FindingsView(props: { readonly ports: FindingsPorts }) {
  const { ports } = props;
  const version = useSyncExternalStore(ports.subscribe, () => ports.findings.all().length);
  // `version` (the count) only makes the list read again when findings change; the findings themselves are read from the store
  const all = useMemo(() => (version >= 0 ? ports.findings.all() : []), [ports, version]);
  const summary = useMemo(() => summarize(all), [all]);
  const [filter, setFilter] = useState<FindingFilter>({});
  const shown = useMemo(() => listed([...all], filter), [all, filter]);
  const set = (patch: Partial<Record<keyof FindingFilter, string | number | undefined>>) =>
    setFilter((current) => Object.fromEntries(Object.entries({ ...current, ...patch }).filter(([, value]) => value !== undefined && value !== '')) as FindingFilter);

  const [checks, setChecks] = useState<ContentChecks | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void contentChecks(ports.state(), { ...(ports.checkSmarts === undefined ? {} : { checkSmarts: ports.checkSmarts }), ...(ports.contradictions === undefined ? {} : { contradictions: ports.contradictions }) }).then((done) => {
      if (live) setChecks(done);
    });
    return () => {
      live = false;
    };
  }, [ports]);
  const notices = ports.layoutNotices();

  return (
    <section aria-label="Findings">
      <p className={styles.lead}>What the checks found in the data now. This is derived, never stored: fix the record and the finding goes. Marking records verified is the review queue's job.</p>
      <p role="status" className={styles.meta}>{summary.total === 0 ? 'No findings.' : `${summary.total} ${summary.total === 1 ? 'finding' : 'findings'}.`}</p>
      <Counts label="Counts by severity" items={summary.bySeverity} word={(key) => SEVERITY_WORDS[key as Severity] ?? key} />
      <Counts label="Counts by rule" items={summary.byRule} />
      <Counts label="Counts by record kind" items={summary.byKind} />
      <div className={styles.filters}>
        <label>
          Severity
          <select value={filter.severity ?? ''} onChange={(e) => set({ severity: e.target.value })}>
            <option value="">All</option>
            {summary.bySeverity.map((c) => (
              <option key={c.key} value={c.key}>{SEVERITY_WORDS[c.key as Severity] ?? c.key}</option>
            ))}
          </select>
        </label>
        <label>
          Rule
          <select value={filter.rule ?? ''} onChange={(e) => set({ rule: e.target.value })}>
            <option value="">All</option>
            {summary.byRule.map((c) => (
              <option key={c.key} value={c.key}>{c.key}</option>
            ))}
          </select>
        </label>
        <label>
          Record kind
          <select value={filter.kind ?? ''} onChange={(e) => set({ kind: e.target.value })}>
            <option value="">All</option>
            {summary.byKind.map((c) => (
              <option key={c.key} value={c.key}>{c.key}</option>
            ))}
          </select>
        </label>
        <label>
          Level
          <select value={filter.level ?? ''} onChange={(e) => set({ level: num(e.target.value) as ValidationLevel | undefined })}>
            <option value="">All</option>
            {([1, 2, 3, 4] as const).map((level) => (
              <option key={level} value={level}>{LEVEL_WORDS[level]}</option>
            ))}
          </select>
        </label>
      </div>
      {shown.length > MAX_FINDINGS_LISTED ? <p className={styles.note}>Showing the first {MAX_FINDINGS_LISTED} of {shown.length}. Narrow the filters to see the rest.</p> : null}
      <ul className={styles.list} aria-label="Findings">
        {shown.slice(0, MAX_FINDINGS_LISTED).map((finding) => (
          <li key={finding.id} className={styles.card}>
            <p className={styles.cardTitle}>{SEVERITY_WORDS[finding.severity]} · {finding.ruleId} · {LEVEL_WORDS[finding.level]}</p>
            <p className={styles.state}>{finding.message}</p>
            <p className={styles.meta}>{finding.subject.kind} {finding.subject.id}{finding.path === undefined ? '' : ` · ${finding.path}`}</p>
            <Button onClick={() => ports.open(finding.subject, nameOfRef(ports.state(), finding.subject as RecordRef))}>Open {finding.subject.kind} {finding.subject.id}</Button>
          </li>
        ))}
      </ul>
      <h3>Accuracy checks</h3>
      {checks === undefined ? <p className={styles.meta}>Checking…</p> : (
        <>
          <p className={styles.meta}>{checks.warnings.length === 0 ? 'No warnings from the accuracy checks.' : `${checks.warnings.length} ${checks.warnings.length === 1 ? 'warning' : 'warnings'} from the accuracy checks.`}</p>
          <ul className={styles.list} aria-label="Accuracy warnings">
            {checks.warnings.slice(0, MAX_FINDINGS_LISTED).map((warning, at) => (
              <li key={at} className={styles.card}>
                <p className={styles.cardTitle}>{CHECK_WORDS[warning.check]}</p>
                <p className={styles.state}>{warning.message}</p>
                <Button onClick={() => ports.open(warning.subject, nameOfRef(ports.state(), warning.subject as RecordRef))}>Open {warning.subject.kind} {warning.subject.id}</Button>
              </li>
            ))}
          </ul>
          <p className={styles.note}>Not checked: {checks.notChecked.join(' ')}</p>
        </>
      )}
      {notices.length === 0 ? null : (
        <>
          <h3>Layout notices</h3>
          <ul className={styles.list} aria-label="Layout notices">
            {notices.map((notice, at) => (
              <li key={at} className={styles.card}>{notice}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
