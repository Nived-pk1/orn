/** "Export picture" of one reaction card (step 8.6 A2): the dialog and, off screen, the card at its standard sizes. Lazy. */
import { useRef } from 'react';
import type { FamilyCard } from '@/core/graph';
import { FamilyEnvContext, useFamilyEnv, type FamilyEnv } from '../family-env';
import { useNavigator } from '../navigator-context';
import { CardSheet } from './card-sheet';
import { PictureDialog } from './picture-dialog';
import { NOT_READY, savePicture, settled, sheetPicture, Stage, useSaving } from './use-picture';
import styles from './export.module.css';

/** The environment of a card laid out for a picture: standard sizes, nothing to open. */
export function exportEnv(env: FamilyEnv): FamilyEnv {
  const { openStructure: _open, openNamed: _named, equation: _equation, confusablesOf: _confusable, ...rest } = env;
  return { ...rest, exporting: true };
}

export interface CardPictureProps {
  readonly card: FamilyCard;
  readonly outside?: string;
  readonly onClose: () => void;
}

export default function CardPicture(props: CardPictureProps) {
  const { ports } = useNavigator();
  const env = useFamilyEnv();
  const stage = useRef<HTMLDivElement>(null);
  const { busy, error, run } = useSaving(props.onClose);
  const phone = env.layout === 'phone';
  return (
    <>
      <Stage stage={stage} phone={phone}>
        <FamilyEnvContext.Provider value={exportEnv(env)}>
          <div className={phone ? styles.sheetPhone : styles.sheetCard} data-sheet="">
            <CardSheet card={props.card} {...(props.outside === undefined ? {} : { outside: props.outside })} />
          </div>
        </FamilyEnvContext.Provider>
      </Stage>
      <PictureDialog
        onClose={props.onClose}
        busy={busy}
        {...(error === undefined ? {} : { error })}
        onDownload={(format) =>
          run(async () => {
            const root = stage.current;
            const sheet = root?.querySelector('[data-sheet]');
            if (root === null || sheet === null || sheet === undefined || !(await settled(root, ports.timers))) return NOT_READY;
            return savePicture({ stage: root, name: props.card.name, format, ports, picture: (copy) => sheetPicture(sheet, copy) });
          })
        }
      />
    </>
  );
}
