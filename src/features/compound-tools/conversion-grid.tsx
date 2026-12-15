/**
 * The conversion grid (G1): from a family to another, in one step or in two, from the general cards of the data. Pick a family to turn from and
 * see every family it goes to, with the cards; or open the whole grid and press a cell. Families shown are chosen with check boxes. A card with
 * limits or written for only part of a family says so; a path of two steps names the family in the middle. Nothing is stored.
 */
import { useId, useMemo, useState } from 'react';
import { conversionGrid, defaultGridFamilies, type GridCard, type GridCell } from '@/core/graph';
import type { ToolsPorts } from './contracts';
import { useWorld } from './use-world';
import styles from './tools.module.css';

const SHOWN = 18;
const CHOICES = 30;

const short = (cell: GridCell): string => (cell.kind === 'none' ? '' : cell.kind === 'one_step' ? (cell.cards.length === 1 ? '1 card' : `${cell.cards.length} cards`) : `2 steps via ${cell.via.name}`);

function Cards(props: { readonly cards: readonly GridCard[]; readonly onSelect: (id: string) => void }) {
  return (
    <ul className={styles.list}>
      {props.cards.map((card) => (
        <li key={card.reactionId} className={styles.card}>
          <button type="button" className={styles.cardName} onClick={() => props.onSelect(card.reactionId)}>
            {card.name}
          </button>
          {card.reagents.length === 0 ? null : <span className={styles.words}>Reagents: {card.reagents.join(', ')}</span>}
          {card.alsoWith === undefined ? null : <span className={styles.words}>Also needs {card.alsoWith.join(' and ')} as a second reactant.</span>}
          {card.onlyFor === undefined ? null : <span className={styles.words}>Written for {card.onlyFor} only.</span>}
          {card.hasLimits ? <span className={styles.words}>This card has limits: not every compound of the family goes this way.</span> : null}
        </li>
      ))}
    </ul>
  );
}

function Detail(props: { readonly cell: GridCell; readonly onSelect: (id: string) => void }) {
  const { cell } = props;
  if (cell.kind === 'none') return <p className={styles.muted}>The data has no card, and no path of two steps, for this.</p>;
  if (cell.kind === 'one_step') return <Cards cards={cell.cards} onSelect={props.onSelect} />;
  return (
    <>
      <p className={styles.words}>No single card; two steps through {cell.via.name}:</p>
      <Cards cards={[cell.first, cell.second]} onSelect={props.onSelect} />
    </>
  );
}

export function ConversionGridPage(props: { readonly ports: ToolsPorts }) {
  const { ports } = props;
  const world = useWorld(props.ports, []);
  const choices = useMemo(() => defaultGridFamilies(world.ctx, CHOICES), [world.ctx]);
  const [shown, setShown] = useState<readonly string[] | undefined>();
  const ids = useMemo(() => (shown ?? choices.slice(0, SHOWN)).filter((id) => choices.includes(id)), [shown, choices]);
  const grid = useMemo(() => conversionGrid(world.ctx, ids), [world.ctx, ids]);
  const [from, setFrom] = useState<string>();
  const [to, setTo] = useState<string>();
  const fromId = useId();
  const row = grid.families.findIndex((one) => one.familyId === (from ?? grid.families[0]?.familyId));
  const picked = grid.cells[row];
  const column = grid.families.findIndex((one) => one.familyId === to);
  const toggle = (id: string): void => setShown(ids.includes(id) ? ids.filter((one) => one !== id) : choices.filter((one) => one === id || ids.includes(one)));
  if (grid.families.length === 0) return <p className={styles.muted}>The data has no general cards to build a grid from.</p>;
  return (
    <div className={styles.section}>
      <p className={styles.muted}>From a family to another, in one step or two, from the general cards of the data. Nothing is saved.</p>
      {grid.hidden > 0 ? <p className={styles.notice}>{grid.hidden} general cards are outside the chosen exam and are left out.</p> : null}
      <div className={styles.row}>
        <label htmlFor={fromId}>Turn this family</label>
        <select id={fromId} value={grid.families[row]?.familyId} onChange={(event) => (setFrom(event.target.value), setTo(undefined))}>
          {grid.families.map((one) => (
            <option key={one.familyId} value={one.familyId}>
              {one.name}
            </option>
          ))}
        </select>
      </div>
      <table className={styles.table} aria-label={`From ${grid.families[row]?.name ?? ''}`}>
        <thead>
          <tr>
            <th scope="col">Into</th>
            <th scope="col">How</th>
          </tr>
        </thead>
        <tbody>
          {grid.families.map((one, j) => {
            const cell = picked?.[j] as GridCell;
            return (
              <tr key={one.familyId}>
                <th scope="row">{one.name}</th>
                <td>
                  {cell.kind === 'none' ? (
                    <span className={styles.muted}>{j === row ? '—' : 'No card, no two-step path'}</span>
                  ) : (
                    <button type="button" className={styles.cardName} aria-pressed={to === one.familyId} onClick={() => setTo(to === one.familyId ? undefined : one.familyId)}>
                      {short(cell)}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {column >= 0 && picked?.[column] !== undefined ? (
        <section className={styles.family} aria-label={`${grid.families[row]?.name} to ${grid.families[column]?.name}`}>
          <h3>
            {grid.families[row]?.name} to {grid.families[column]?.name}
          </h3>
          <Detail cell={picked[column] as GridCell} onSelect={ports.select} />
        </section>
      ) : null}
      <details>
        <summary>Families shown ({ids.length})</summary>
        <ul className={styles.list} aria-label="Families shown">
          {choices.map((id) => (
            <li key={id}>
              <label>
                <input type="checkbox" checked={ids.includes(id)} onChange={() => toggle(id)} /> {world.describe({ kind: 'class', id })}
              </label>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
