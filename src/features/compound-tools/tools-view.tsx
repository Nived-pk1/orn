/**
 * The Check and compare page (step 9.10): three tabs, each a question about compounds the data answers with its own words: Any compound,
 * Check my answer, Tell them apart. Read-only; a typed compound lives only on this page. Tabs follow the arrow keys.
 */
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { AnyCompound } from './any-compound';
import { CheckAnswer } from './check-answer';
import { ConversionGridPage } from './conversion-grid';
import type { ToolsPorts } from './contracts';
import { LearnFirst } from './learn-first';
import { TellApart } from './tell-apart';
import styles from './tools.module.css';

const TABS = [
  { id: 'any', label: 'Any compound' },
  { id: 'answer', label: 'Check my answer' },
  { id: 'apart', label: 'Tell them apart' },
  { id: 'grid', label: 'Conversion grid' },
  { id: 'first', label: 'Learn these first' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function ToolsView(props: { readonly ports: ToolsPorts }) {
  const [tab, setTab] = useState<TabId>('any');
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (event: KeyboardEvent, at: number): void => {
    const next = event.key === 'ArrowRight' ? (at + 1) % TABS.length : event.key === 'ArrowLeft' ? (at + TABS.length - 1) % TABS.length : event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : undefined;
    if (next === undefined) return;
    event.preventDefault();
    setTab((TABS[next] as (typeof TABS)[number]).id);
    refs.current[next]?.focus();
  };
  return (
    <section className={styles.view} aria-label="Check and compare">
      <h2 className={styles.title}>Check and compare</h2>
      <div role="tablist" aria-label="Check and compare" className={styles.tabs}>
        {TABS.map((one, at) => (
          <button
            key={one.id}
            ref={(node) => {
              refs.current[at] = node;
            }}
            id={`${base}-${one.id}`}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={tab === one.id}
            aria-controls={`${base}-panel`}
            tabIndex={tab === one.id ? 0 : -1}
            onClick={() => setTab(one.id)}
            onKeyDown={(event) => move(event, at)}
          >
            {one.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${tab}`}>
        {tab === 'any' ? <AnyCompound ports={props.ports} /> : tab === 'answer' ? <CheckAnswer ports={props.ports} /> : tab === 'apart' ? <TellApart ports={props.ports} /> : tab === 'grid' ? <ConversionGridPage ports={props.ports} /> : <LearnFirst ports={props.ports} />}
      </div>
    </section>
  );
}
