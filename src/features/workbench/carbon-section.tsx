/**
 * The carbon change of a reaction (step 4c): for a reactant and a product, the product's carbons minus the reactant's, or "unknown". One row per
 * pair; a pair stated twice is said. No chemistry: the numbers are the author's.
 */
import { Button } from '@/ui/primitives';
import { addCarbon, carbonViewOf, hasRepeatedPair, reactantsOf, removeCarbon, setCarbon } from './limits-model';
import { outcomesViewOf } from './outcome-view';
import type { RecordPickerPort } from './record-picker-contracts';
import type { SectionProps } from './section-props';
import styles from './editor.module.css';

export function CarbonSection(props: SectionProps & { readonly picker?: RecordPickerPort | undefined }) {
  const { picker, unavailable } = props;
  const locked = unavailable !== undefined;
  const rows = carbonViewOf(props.draft);
  const reactants = reactantsOf(props.draft);
  const named = (ref: { readonly kind: string; readonly id: string } | undefined): string => (ref === undefined ? 'No substance' : (picker?.describe(ref.kind as 'species', ref.id)?.name ?? ref.id));
  const products = outcomesViewOf(props.draft).flatMap((outcome) => outcome.products.map((product) => ({ id: product.id, words: named(product.substance) })));
  return (
    <div data-field-path="carbonChange">
      <h4>Carbon change</h4>
      {rows.length === 0 ? <p className={styles.hint}>Not stated.</p> : null}
      <ul className={styles.list} aria-label="Carbon change">
        {rows.map((row, index) => (
          <li key={index} className={props.phone === true ? `${styles.row} ${styles.rowPhone}` : styles.row} data-field-path={`carbonChange[${index}]`}>
            <label htmlFor={`carbon-${index}-from`}>From</label>
            <select id={`carbon-${index}-from`} value={row.reactantParticipantId} disabled={locked} onChange={(event) => props.onEdit(setCarbon(index, 'reactantParticipantId', event.target.value))}>
              {reactants.map((r) => (
                <option key={r.id} value={r.id}>
                  {named(r.ref)}
                </option>
              ))}
            </select>
            <label htmlFor={`carbon-${index}-to`}>To</label>
            <select id={`carbon-${index}-to`} value={row.productId} disabled={locked} onChange={(event) => props.onEdit(setCarbon(index, 'productId', event.target.value))}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.words}
                </option>
              ))}
            </select>
            <label htmlFor={`carbon-${index}-delta`}>Carbons gained (negative: lost)</label>
            <input id={`carbon-${index}-delta`} type="number" step={1} value={typeof row.delta === 'number' ? row.delta : ''} readOnly={locked || row.delta === 'unknown'} data-field-path={`carbonChange[${index}].delta`} onChange={(event) => props.onEdit(setCarbon(index, 'delta', event.target.value === '' ? undefined : Number(event.target.value)), `carbonChange[${index}].delta`)} />
            <label>
              <input type="checkbox" checked={row.delta === 'unknown'} disabled={locked} onChange={(event) => props.onEdit(setCarbon(index, 'delta', event.target.checked ? 'unknown' : 0))} /> Unknown
            </label>
            <Button aria-label={`Remove carbon change ${index + 1}`} {...(unavailable === undefined ? { onClick: () => props.onEdit(removeCarbon(index)) } : { unavailable })}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {hasRepeatedPair(rows) ? <p role="alert" className={styles.notice}>One pair of reactant and product is stated twice. Remove one of them.</p> : null}
      <Button {...(unavailable !== undefined ? { unavailable } : reactants.length === 0 || products.length === 0 ? { unavailable: 'add a reactant and a product first' } : { onClick: () => props.onEdit(addCarbon(reactants[0]?.id ?? '', products[0]?.id ?? '')) })}>
        Add a carbon change
      </Button>
    </div>
  );
}
