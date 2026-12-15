/**
 * One line that names a compound (T1's reader: a name in the data, a structure code, or a JEE-scope name). It is read when "Read" is pressed or
 * Enter is hit, never while typing. Under it, in words: what was read, where it came from, and the drawing when there is one; a refusal says why.
 */
import { useEffect, useId, useState, type FormEvent } from 'react';
import type { ToolsPorts } from './contracts';
import { namedList, type SlotState } from './use-world';
import styles from './tools.module.css';

export const SOURCE_WORDS: Readonly<Record<'data' | 'smiles' | 'name', string>> = {
  data: "in ORN's data",
  smiles: 'read from the structure code',
  name: 'read from the name',
};

function Drawing(props: { readonly ports: ToolsPorts; readonly slot: Extract<SlotState, { state: 'ready' }> }) {
  const { ports, slot } = props;
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let live = true;
    setUrl(undefined);
    if (ports.draw !== undefined) void ports.draw(slot.structure).then((made) => live && setUrl(made));
    return () => {
      live = false;
    };
  }, [ports, slot.structure]);
  return url === undefined ? null : <img className={styles.drawing} src={url} alt={`Structure of ${slot.name}`} />;
}

export function CompoundInput(props: { readonly ports: ToolsPorts; readonly label: string; readonly text: string; readonly slot: SlotState; readonly onCommit: (text: string) => void; readonly placeholder?: string }) {
  const { ports, slot } = props;
  const [draft, setDraft] = useState(props.text);
  const id = useId();
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    props.onCommit(draft.trim());
  };
  return (
    <form className={styles.section} onSubmit={submit}>
      <div className={styles.row}>
        <label htmlFor={id}>{props.label}</label>
        <input id={id} className={styles.field} type="text" value={draft} placeholder={props.placeholder ?? 'A name or a structure code'} onChange={(event) => setDraft(event.target.value)} autoComplete="off" spellCheck={false} />
        <button type="submit">Read</button>
      </div>
      <div aria-live="polite">
        {slot.state === 'reading' ? <p className={styles.muted}>Reading…</p> : null}
        {slot.state === 'refused' ? (
          <p className={styles.notice} role="alert">
            {slot.problems.join(' ')}
          </p>
        ) : null}
        {slot.state === 'ready' ? (
          <p className={styles.read}>
            <span>
              I read this as <strong>{slot.name}</strong> ({SOURCE_WORDS[slot.source]}).
            </span>
            <Drawing ports={ports} slot={slot} />
            {slot.typed ? <span className={styles.muted}>Not in ORN's data: judged by its groups.</span> : null}
            {slot.notCheckedAgainst.length === 0 ? null : <span className={styles.muted}>This structure could not be checked against these families, which have no structure pattern in the data: {namedList(slot.notCheckedAgainst)}.</span>}
            {slot.alsoSuggested.length === 0 ? null : <span className={styles.muted}>Its structure also suggests: {namedList(slot.alsoSuggested)}. The data does not state this, so it is not used here.</span>}
          </p>
        ) : null}
      </div>
    </form>
  );
}
