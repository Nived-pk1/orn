/**
 * The Diagnostics page (step 9.8): one page with tabs, a select on a phone (as the Explore switch does). The tabs it is given are the tabs it
 * shows: the app registers Findings in Studio only and Quarantine in both, so Study ships no Findings code. Each tab's content is made when
 * the tab is shown.
 */
import { useId, useState, type ReactNode } from 'react';
import { useLayoutMode } from '@/ui/hooks';
import styles from './diagnostics.module.css';

export interface DiagnosticsTab {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
}

export function DiagnosticsView(props: { readonly tabs: readonly DiagnosticsTab[] }) {
  const [current, setCurrent] = useState(props.tabs[0]?.id ?? '');
  const phone = useLayoutMode() === 'phone';
  const selectId = useId();
  const tab = props.tabs.find((t) => t.id === current) ?? props.tabs[0];
  return (
    <article className={styles.page} aria-label="Diagnostics">
      <h1 className={styles.title}>Diagnostics</h1>
      {phone ? (
        <div>
          <label htmlFor={selectId}>Show:</label>
          <select id={selectId} className={styles.select} value={tab?.id} onChange={(e) => setCurrent(e.target.value)}>
            {props.tabs.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>
      ) : (
        <div role="tablist" aria-label="Diagnostics" className={styles.tabs}>
          {props.tabs.map((t) => (
            <button key={t.id} type="button" role="tab" id={`diag-tab-${t.id}`} aria-selected={t.id === tab?.id} aria-controls={`diag-panel-${t.id}`} className={styles.tab} onClick={() => setCurrent(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      {tab === undefined ? null : (
        <div role={phone ? undefined : 'tabpanel'} id={`diag-panel-${tab.id}`} {...(phone ? {} : { 'aria-labelledby': `diag-tab-${tab.id}` })}>
          {tab.content}
        </div>
      )}
    </article>
  );
}
