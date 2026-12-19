/**
 * Tell them apart (F2): two or more compounds, and the tests of the data that tell them apart: the test, what is seen for each compound, and
 * which tests are decisive (every compound known, a mix of seen and not seen). A compound the data does not state for a test is "not known",
 * never "no". The data's words only.
 */
import { useMemo, useState } from 'react';
import { distinguish, type CellKind } from '@/core/graph';
import { CompoundInput } from './compound-input';
import type { ToolsPorts } from './contracts';
import { CHECKING_WORDS, useWorld } from './use-world';
import styles from './tools.module.css';

const CELL: Readonly<Record<CellKind, string>> = { positive: 'Positive', negative: 'Negative', expected: 'Expected, not checked', unknown: 'Not known' };
const MAX_COMPOUNDS = 4;

export function TellApart(props: { readonly ports: ToolsPorts }) {
  const { ports } = props;
  const [texts, setTexts] = useState<readonly string[]>(['', '']);
  const world = useWorld(ports, texts);
  const ready = world.slots.flatMap((slot) => (slot.state === 'ready' ? [slot] : []));
  const result = useMemo(() => (ready.length < 2 || world.status !== 'ready' ? undefined : distinguish(world.ctx, ready.map((slot) => slot.ref))), [world.ctx, world.slots, world.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (at: number) => (text: string) => setTexts((held) => held.map((one, i) => (i === at ? text : one)));
  return (
    <div className={styles.section}>
      <p className={styles.muted}>Give two or more compounds. Nothing is saved.</p>
      {world.notes.map((note) => (
        <p key={note} className={styles.notice}>
          {note}
        </p>
      ))}
      {world.status === 'checking' && ready.length > 0 ? <p className={styles.muted} role="status">{CHECKING_WORDS}</p> : null}
      {texts.map((text, i) => (
        <CompoundInput key={i} ports={ports} label={`Compound ${i + 1}`} text={text} slot={world.slots[i] ?? { state: 'empty' }} onCommit={set(i)} />
      ))}
      <div className={styles.row}>
        {texts.length < MAX_COMPOUNDS ? (
          <button type="button" onClick={() => setTexts((held) => [...held, ''])}>
            Add a compound
          </button>
        ) : null}
        {texts.length > 2 ? (
          <button type="button" onClick={() => setTexts((held) => held.slice(0, -1))}>
            Remove the last compound
          </button>
        ) : null}
      </div>
      {result === undefined ? null : result.rows.length === 0 ? (
        <p className={styles.notice} role="status">
          The data holds no test that says anything about these compounds.{result.unchecked > 0 ? ` ${result.unchecked} tests were looked at and say nothing about them.` : ''}
        </p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table} aria-label="Tests">
            <thead>
              <tr>
                <th scope="col">Test</th>
                {ready.map((slot, i) => (
                  <th key={i} scope="col">
                    {slot.name}
                  </th>
                ))}
                <th scope="col">Tells them apart</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">
                    {row.name}
                    <ul className={styles.rowCards}>
                      {row.cards.map((card) => (
                        <li key={card.id}>
                          <button type="button" className={styles.cardName} onClick={() => ports.select(card.id)}>
                            {card.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </th>
                  {row.cells.map((cell, i) => (
                    <td key={i}>
                      <strong>{row.bySight && cell.observation !== undefined ? cell.observation : CELL[cell.kind]}</strong>
                      {cell.observation === undefined || row.bySight ? null : <div className={styles.words}>{cell.observation}</div>}
                      {cell.reason === undefined ? null : <div className={styles.words}>{cell.reason}</div>}
                    </td>
                  ))}
                  <td>{row.decisive ? (row.bySight ? 'Yes, by what you see' : 'Yes') : 'Not on its own'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result !== undefined && result.rows.length > 0 && result.unchecked > 0 ? <p className={styles.muted}>{result.unchecked} other tests say nothing about these compounds.</p> : null}
    </div>
  );
}
