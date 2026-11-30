/**
 * "Export picture" of a family page (step 8.6 A2): one tall picture. The first cards (at most 60) are laid out off screen and measured;
 * when the page does not fit the bound the dialog says so and offers the whole page as SVG only or the first part. Lazy.
 */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { FamilyEnvContext, useFamilyEnv } from '../family-env';
import type { FamilyItem } from '../family-items';
import { useNavigator } from '../navigator-context';
import { firstPart, MAX_PICTURE_CARDS, MAX_WHOLE_CARDS, oversizeWords } from './bounds';
import { exportEnv } from './card-picture';
import { FamilySheet } from './family-sheet';
import { PictureDialog } from './picture-dialog';
import { NOT_READY, savePicture, settled, sheetPicture, Stage, useSaving } from './use-picture';
import styles from './export.module.css';

export interface FamilyPictureProps {
  readonly name: string;
  readonly summary: string;
  readonly items: readonly FamilyItem[];
  readonly examName: string | undefined;
  readonly outsideOf: (reactionId: string) => string | undefined;
  readonly onClose: () => void;
}

export default function FamilyPicture(props: FamilyPictureProps) {
  const { ports } = useNavigator();
  const env = useFamilyEnv();
  const stage = useRef<HTMLDivElement>(null);
  const total = props.items.filter((item) => item.kind === 'card').length;
  const [cards, setCards] = useState(Math.min(total, MAX_PICTURE_CARDS));
  const [part, setPart] = useState<{ readonly cards: number; readonly left: number } | undefined>(undefined);
  const [unready, setUnready] = useState(false);
  const { busy, error, run } = useSaving(props.onClose);
  const phone = env.layout === 'phone';
  // measured once, on the first layout with its drawings: what fits in one picture
  useEffect(() => {
    const root = stage.current;
    if (root === null || part !== undefined) return;
    void settled(root, ports.timers).then((ready) => {
      if (!ready) return setUnready(true);
      const sheet = root.querySelector('[data-sheet]');
      if (sheet === null) return;
      const top = sheet.getBoundingClientRect().top;
      setPart(firstPart([...sheet.querySelectorAll('[data-export-card]')].map((card) => card.getBoundingClientRect().bottom - top), total));
    });
  }, [part, ports, total]);
  const left = total - cards;
  const over = part !== undefined && part.left > 0;
  const scopes = !over
    ? undefined
    : [
        { value: 'part', label: `First part (${part.cards} cards)` },
        ...(total <= MAX_WHOLE_CARDS ? [{ value: 'whole', label: 'Whole page (SVG only)', svgOnly: true }] : []),
      ];
  const problem = error ?? (unready ? NOT_READY : undefined);
  return (
    <>
      <Stage stage={stage} phone={phone}>
        <FamilyEnvContext.Provider value={exportEnv(env)}>
          <div className={phone ? styles.sheetPhone : styles.sheetFamily} data-sheet="">
            <FamilySheet items={props.items} summary={props.summary} cards={cards} left={left} examName={props.examName} outsideOf={props.outsideOf} />
          </div>
        </FamilyEnvContext.Provider>
      </Stage>
      <PictureDialog
        onClose={props.onClose}
        busy={busy || (part === undefined && !unready)}
        {...(problem === undefined ? {} : { error: problem })}
        {...(over ? { oversize: oversizeWords(total) } : {})}
        {...(scopes === undefined ? {} : { scopes })}
        onDownload={(format, scope) =>
          run(async () => {
            const root = stage.current;
            if (root === null || part === undefined) return NOT_READY;
            // the part chosen is laid out before it is measured again
            flushSync(() => setCards(scope === 'whole' ? total : part.cards));
            const sheet = root.querySelector('[data-sheet]');
            if (sheet === null || !(await settled(root, ports.timers))) return NOT_READY;
            return savePicture({ stage: root, name: props.name, format, ports, picture: (copy) => sheetPicture(sheet, copy) });
          })
        }
      />
    </>
  );
}
