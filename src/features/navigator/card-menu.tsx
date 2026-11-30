/** A reaction card's "..." menu (step 8.6 A2): "Export picture". Its clicks are the menu's own, never the card's. */
import { useState } from 'react';
import type { FamilyCard } from '@/core/graph';
import { Icon, Menu } from '@/ui/primitives';
import { ExportPicture } from './export/export-lazy';
import styles from './family-page.module.css';

export function CardMenu(props: { readonly card: FamilyCard; readonly outside?: string }) {
  const [exporting, setExporting] = useState(false);
  return (
    <span className={styles.cardMenu} onClick={(event) => event.stopPropagation()}>
      <Menu label="Card menu" trigger={<Icon name="more-horizontal" />} items={[{ id: 'export-picture', label: 'Export picture', onSelect: () => setExporting(true) }]} />
      {exporting ? <ExportPicture kind="card" card={props.card} {...(props.outside === undefined ? {} : { outside: props.outside })} onClose={() => setExporting(false)} /> : null}
    </span>
  );
}
