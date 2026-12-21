/**
 * Any compound (T2): a compound by name or structure; the families it is in (stored, or found from its groups), the general cards of each with
 * what the data says about them for THIS compound; what it does with a chosen reagent, family by family; and, with a second compound, what
 * happens when the two are together. Every sentence is the data's or route search's; nothing is decided here.
 */
import { useMemo, useState } from 'react';
import { compoundView, pairView, reactivityMap, type FamilyCards, type MapRow, type Reactivity } from '@/core/graph';
import type { RecordRef } from '@/core/schema';
import { CardRow } from './card-line';
import { CardRing } from './card-ring';
import { CompoundInput } from './compound-input';
import type { ToolsPorts } from './contracts';
import { PickSearch } from './pick-search';
import { CHECKING_WORDS, useWorld } from './use-world';
import styles from './tools.module.css';

/** The cards a reactivity map says the compound reacts by. */
const reacting = (rows: readonly MapRow[]): string[] => rows.flatMap((row) => (row.result === 'reacts' && row.cardId !== undefined ? [row.cardId] : []));

const RESULT: Readonly<Record<Reactivity, string>> = { reacts: 'Reacts', doesnt: 'Does not react', other_way: 'Reacts another way', together: 'Only together', unknown: 'Not known' };

function Families(props: { readonly families: readonly FamilyCards[]; readonly onSelect: (id: string) => void }) {
  const { families } = props;
  const held = new Set(families.map((family) => family.familyId));
  const roots = families.filter((family) => family.parentId === undefined || !held.has(family.parentId));
  const under = (id: string): FamilyCards[] => families.filter((family) => family.parentId === id);
  const one = (family: FamilyCards, depth: number) => (
    <section key={family.familyId} className={`${styles.family} ${depth > 0 ? styles.nested : ''}`} aria-label={family.name}>
      <h3>{family.name}</h3>
      {family.cards.length === 0 ? <p className={styles.muted}>No general card is written for this family.</p> : null}
      <ul className={styles.list}>
        {family.cards.map((line) => (
          <CardRow key={line.reactionId} line={line} onSelect={props.onSelect} />
        ))}
      </ul>
      {under(family.familyId).map((child) => one(child, depth + 1))}
    </section>
  );
  return <>{roots.map((family) => one(family, 0))}</>;
}

function MapTable(props: { readonly rows: readonly MapRow[]; readonly onSelect: (id: string) => void }) {
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Group or family</th>
            <th scope="col">Result</th>
            <th scope="col">Why</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((row) => (
            <tr key={row.familyId}>
              <th scope="row">{row.name}</th>
              <td>{RESULT[row.result]}</td>
              <td>
                {row.cardId === undefined ? null : (
                  <button type="button" className={styles.cardName} onClick={() => props.onSelect(row.cardId as string)}>
                    Open the card
                  </button>
                )}{' '}
                {row.reason}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AnyCompound(props: { readonly ports: ToolsPorts }) {
  const { ports } = props;
  const [texts, setTexts] = useState<readonly string[]>(['', '']);
  const [reagent, setReagent] = useState<{ readonly ref: RecordRef; readonly title: string }>();
  const world = useWorld(ports, texts);
  const [a, b] = world.slots;
  const aRef = a?.state === 'ready' ? a.ref : undefined;
  const bRef = b?.state === 'ready' ? b.ref : undefined;
  // no verdict while the chemistry facts are awaited, or when they did not come: the page says which
  const settled = world.status === 'ready';
  const view = useMemo(() => (aRef === undefined || !settled ? undefined : compoundView(world.ctx, aRef.id)), [world.ctx, aRef, settled]);
  const map = useMemo(() => (aRef === undefined || reagent === undefined || !settled ? undefined : reactivityMap(world.ctx, aRef.id, reagent.ref)), [world.ctx, aRef, reagent, settled]);
  const pair = useMemo(() => (aRef === undefined || bRef === undefined || !settled ? undefined : pairView(world.ctx, aRef.id, bRef.id)), [world.ctx, aRef, bRef, settled]);
  const set = (at: number) => (text: string) => setTexts((held) => held.map((one, i) => (i === at ? text : one)));
  return (
    <div className={styles.section}>
      <CompoundInput ports={ports} label="Compound" text={texts[0] ?? ''} slot={a ?? { state: 'empty' }} onCommit={set(0)} />
      {world.notes.map((note) => (
        <p key={note} className={styles.notice}>
          {note}
        </p>
      ))}
      {world.status === 'checking' && (aRef !== undefined || bRef !== undefined) ? <p className={styles.muted} role="status">{CHECKING_WORDS}</p> : null}
      {view === undefined && aRef === undefined ? <p className={styles.muted}>Type a name or a structure code, then press Read.</p> : null}
      {view === undefined ? null : (
        <>
          <h3 className={styles.title}>What it can do</h3>
          {view.families.length === 0 && view.own.length === 0 ? <p className={styles.muted}>The data puts this compound in no family that has a card.</p> : null}
          <Families families={view.families} onSelect={ports.select} />
          {view.own.length === 0 ? null : (
            <section className={styles.family} aria-label="Cards written for this compound">
              <h3>Written for this compound</h3>
              <ul className={styles.list}>
                {view.own.map((line) => (
                  <CardRow key={line.reactionId} line={line} onSelect={ports.select} />
                ))}
              </ul>
            </section>
          )}
          {view.more > 0 ? <p className={styles.muted}>{view.more} more general cards were not judged (over the limit).</p> : null}
          <h3 className={styles.title}>With a reagent</h3>
          <PickSearch ports={ports} label="Reagent" reagents onPick={(ref, title) => setReagent({ ref, title })} />
          {reagent === undefined ? null : (
            <p className={styles.row}>
              <span>
                Reagent: <strong>{reagent.title}</strong>
              </span>
              <button type="button" onClick={() => setReagent(undefined)}>
                Clear reagent
              </button>
            </p>
          )}
          {map === undefined ? null : (
            <>
              {map.note === undefined ? null : <p className={styles.notice}>{map.note}</p>}
              <MapTable rows={map.rows} onSelect={ports.select} />
              {aRef === undefined ? null : <CardRing ports={ports} world={world} compoundId={aRef.id} reactionIds={reacting(map.rows)} named />}
            </>
          )}
          <h3 className={styles.title}>With a second compound</h3>
          <CompoundInput ports={ports} label="Second compound" text={texts[1] ?? ''} slot={b ?? { state: 'empty' }} onCommit={set(1)} />
          {pair === undefined ? null : (
            <>
              <h4>Cards that carry the first compound with the second beside it</h4>
              {pair.aWith.length === 0 ? <p className={styles.muted}>None in the data.</p> : <ul className={styles.list}>{pair.aWith.map((line) => <CardRow key={`a${line.reactionId}`} line={line} onSelect={ports.select} />)}</ul>}
              <h4>Cards that carry the second compound with the first beside it</h4>
              {pair.bWith.length === 0 ? <p className={styles.muted}>None in the data.</p> : <ul className={styles.list}>{pair.bWith.map((line) => <CardRow key={`b${line.reactionId}`} line={line} onSelect={ports.select} />)}</ul>}
              {pair.map.note === undefined ? null : <p className={styles.notice}>{pair.map.note}</p>}
              <h4>What the second compound does to the groups of the first</h4>
              <MapTable rows={pair.map.rows} onSelect={ports.select} />
              {aRef === undefined ? null : <CardRing ports={ports} world={world} compoundId={aRef.id} reactionIds={reacting(pair.map.rows)} named />}
            </>
          )}
        </>
      )}
    </div>
  );
}
