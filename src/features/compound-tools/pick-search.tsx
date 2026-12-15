/** A search box for substances or reagents (Study-safe search through the port): the hits are buttons; a newer ask supersedes an older answer. */
import { useEffect, useId, useRef, useState } from 'react';
import { onePerSubstance } from '@/core/graph';
import type { RecordRef } from '@/core/schema';
import type { SubstanceHit, ToolsPorts } from './contracts';
import styles from './tools.module.css';

const DEBOUNCE_MS = 100;

export function PickSearch(props: { readonly ports: Pick<ToolsPorts, 'searchSubstances' | 'timers' | 'store'>; readonly label: string; readonly reagents: boolean; readonly onPick: (ref: RecordRef, title: string) => void }) {
  const { ports } = props;
  const [text, setText] = useState('');
  const [hits, setHits] = useState<readonly SubstanceHit[]>([]);
  const [message, setMessage] = useState('');
  const serial = useRef(0);
  const id = useId();
  useEffect(() => {
    const mine = (serial.current += 1);
    if (text.trim() === '') {
      setHits([]);
      setMessage('');
      return undefined;
    }
    return ports.timers.after(DEBOUNCE_MS, () => {
      void ports.searchSubstances(text.trim(), { reagents: props.reagents }).then((answer) => {
        if (mine !== serial.current) return;
        // a reagent box takes reagents AND compounds, each substance once; a compound box takes compounds and families
        setHits(answer.ok ? (props.reagents ? onePerSubstance({ state: ports.store.getState() }, answer.hits) : answer.hits.filter((hit) => hit.ref.kind !== 'reagent')) : []);
        setMessage(answer.ok ? (answer.hits.length === 0 ? 'Nothing matches.' : '') : `Search is not available: ${answer.message}`);
      });
    });
  }, [text, ports, props.reagents]);
  return (
    <div className={styles.section}>
      <div className={styles.row}>
        <label htmlFor={id}>{props.label}</label>
        <input id={id} className={styles.field} type="search" value={text} onChange={(event) => setText(event.target.value)} autoComplete="off" />
      </div>
      {message === '' ? null : <p className={styles.muted}>{message}</p>}
      {hits.length === 0 ? null : (
        <ul className={styles.hits} aria-label={`${props.label}: matches`}>
          {hits.map((hit) => (
            <li key={`${hit.ref.kind}:${hit.ref.id}`}>
              <button
                type="button"
                aria-label={`Choose ${hit.title}`}
                onClick={() => {
                  props.onPick(hit.ref, hit.title);
                  setText('');
                }}
              >
                {hit.title}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
