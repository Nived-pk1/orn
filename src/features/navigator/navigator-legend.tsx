/**
 * The legend (step 5.5c, extended in 5.5d): a row under the toolbar listing each family group once with its swatch and its name, then
 * what the arrows' marks mean, in words next to small samples (a count chip, a loop, the Unclassified box). The swatch is the tone's
 * tint, border and ink from the tokens; the name is always written (colour is never the only carrier). A sample is decoration
 * (aria-hidden): the words carry the meaning.
 */
import { NO_KEY, type LegendItem, type LegendKey } from './legend';
import sample from './legend-sample.module.css';
import styles from './navigator.module.css';

export function ChipSample() {
  return (
    <svg className={styles.sample} width="28" height="20" viewBox="0 0 28 20" aria-hidden="true" data-sample="chip">
      <rect x="0.5" y="0.5" width="27" height="19" rx="9.5" className={styles.sampleChip} />
      <text x="14" y="14.2" textAnchor="middle" className={styles.sampleText}>
        3
      </text>
    </svg>
  );
}

export function LineSample(props: { readonly dashed: boolean; readonly both?: boolean; readonly tone?: string | undefined }) {
  return (
    <svg className={styles.sample} width="36" height="16" viewBox="0 0 36 16" aria-hidden="true" data-sample={props.dashed ? 'madeFrom' : props.both === true ? 'pair' : 'makes'} {...(props.tone === undefined ? {} : { 'data-tone': props.tone })}>
      {props.both === true ? (
        <>
          {/* two lines, one each way (step 8.4c, C): the upper runs right and is solid, the lower runs left and is dashed */}
          <line x1="2" y1="4.5" x2="29" y2="4.5" className={sample.makes} />
          <path d="M34 4.5 L27 1.5 L27 7.5 Z" className={styles.sampleHead} />
          <line x1="7" y1="11.5" x2="34" y2="11.5" className={styles.sampleLine} strokeDasharray="6 4" />
          <path d="M2 11.5 L9 8.5 L9 14.5 Z" className={styles.sampleHead} />
        </>
      ) : (
        <>
          <line x1="2" y1="8" x2="29" y2="8" className={props.dashed ? styles.sampleLine : sample.makes} {...(props.dashed ? { strokeDasharray: '6 4' } : {})} />
          <path d="M34 8 L27 4.5 L27 11.5 Z" className={styles.sampleHead} />
        </>
      )}
    </svg>
  );
}

function WithinSample() {
  return (
    <svg className={styles.sample} width="28" height="24" viewBox="0 0 28 24" aria-hidden="true" data-sample="within">
      <rect x="0.5" y="2.5" width="27" height="13" rx="2" className={styles.sampleBox} />
      <text x="14" y="22" textAnchor="middle" className={styles.sampleCaption}>
        n
      </text>
    </svg>
  );
}

function UnclassifiedSample() {
  return (
    <svg className={styles.sample} width="28" height="20" viewBox="0 0 28 20" aria-hidden="true" data-sample="unclassified">
      <rect x="0.5" y="2.5" width="27" height="15" rx="3" className={styles.sampleBox} strokeDasharray="2 3" />
    </svg>
  );
}

function OutsideSample() {
  return (
    <svg className={styles.sample} width="28" height="20" viewBox="0 0 28 20" aria-hidden="true" data-sample="outside">
      <rect x="0.5" y="2.5" width="27" height="15" rx="3" className={styles.sampleBox} opacity="0.5" />
      <text x="14" y="14" textAnchor="middle" className={styles.sampleText}>
        –
      </text>
    </svg>
  );
}


export function NavigatorLegend(props: {
  readonly items: readonly LegendItem[];
  readonly keys?: LegendKey;
  readonly outsideNote?: string;
  /** Show or hide the Unclassified box (saved). */
  readonly onToggleUnclassified?: () => void;
  /** Studio only: open the list of compounds that are in no family (step 8.2a, D5). */
  readonly onSeeCompounds?: () => void;
}) {
  const keys = props.keys ?? NO_KEY;
  const explained = keys.lines || keys.chip || keys.pair || keys.within || keys.unclassified !== undefined || props.outsideNote !== undefined;
  if (props.items.length === 0 && !explained) return null;
  const unclassified = keys.unclassified;
  return (
    <div className={styles.legend}>
      {props.items.length === 0 ? null : (
        <ul className={styles.legendList} aria-label="Family groups">
          {props.items.map((item) => (
            <li key={item.group} className={styles.legendItem} data-group={item.group}>
              <span className={styles.swatch} data-tone={item.tone} aria-hidden="true" />
              {item.group}
            </li>
          ))}
        </ul>
      )}
      {!explained ? null : (
        <ul className={styles.legendList} aria-label="What the marks mean">
          {!keys.lines ? null : (
            <>
              <li className={styles.legendItem} data-key="makes">
                <LineSample dashed={false} tone={keys.tone} />
                solid line in the family's colour: what the family makes
              </li>
              <li className={styles.legendItem} data-key="madeFrom">
                <LineSample dashed />
                dashed dark line: what the family is made from
              </li>
            </>
          )}
          {!keys.chip ? null : (
            <li className={styles.legendItem} data-key="chip">
              <ChipSample />
              number of reactions on this arrow
            </li>
          )}
          {!keys.pair ? null : (
            <li className={styles.legendItem} data-key="pair">
              <LineSample dashed={false} both tone={keys.tone} />
              two parallel lines, one for each direction: reactions both ways, a number near each head
            </li>
          )}
          {!keys.within ? null : (
            <li className={styles.legendItem} data-key="within">
              <WithinSample />
              ↻ n: reactions that start and end in the same family (no loop is drawn)
            </li>
          )}
          {props.outsideNote === undefined ? null : (
            <li className={styles.legendItem} data-key="outside">
              <OutsideSample />
              {props.outsideNote}: faded and marked in words, every reaction of the family is outside the chosen exam scope (nothing is hidden)
            </li>
          )}
          {unclassified === undefined ? null : (
            <li className={styles.legendItem} data-key="unclassified">
              <UnclassifiedSample />
              {unclassified.shown
                ? 'Not in a family yet: compounds that no family covers yet'
                : `${unclassified.reactions} ${unclassified.reactions === 1 ? 'reaction leads' : 'reactions lead'} to compounds that are in no family yet`}
              {props.onToggleUnclassified === undefined ? null : (
                <button type="button" className={styles.legendButton} onClick={props.onToggleUnclassified}>
                  {unclassified.shown ? 'Hide' : 'Show'}
                </button>
              )}
              {props.onSeeCompounds === undefined ? null : (
                <button type="button" className={styles.legendButton} onClick={props.onSeeCompounds}>
                  See those compounds
                </button>
              )}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
