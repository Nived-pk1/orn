/**
 * The found routes (step 9.3c section 7). Studio lists them all. Study lists the ones the data states and folds the rest under one counted
 * line, closed until asked: never hidden without the count, and never an unexplained empty list (9.3d).
 */
import { foldedRoutesWords } from '@/core/graph';
import { useStudyChrome } from '@/ui/study-chrome';
import type { SubstanceChoice } from '@/ui/state';
import type { PrecursorPorts } from './contracts';
import type { RouteView } from './model';
import { RouteCard } from './route-card';
import styles from './precursors-view.module.css';

export function FoundRoutes(props: {
  readonly routes: readonly RouteView[];
  /** The chosen starting compounds in words, when any were chosen. */
  readonly startName: string | undefined;
  readonly ports: Pick<PrecursorPorts, 'select' | 'renderCard' | 'whereOnRing'>;
  readonly selected: string | null;
  readonly extrasOf: (route: RouteView) => { readonly savedAs?: { readonly name: string; readonly open: () => void }; readonly onSave?: () => void };
  readonly onContinue: (choice: SubstanceChoice) => void;
}) {
  const fold = useStudyChrome().uncheckedRoutes === 'folded';
  const listed = fold ? props.routes.filter((route) => route.notChecked !== true) : props.routes;
  const folded = fold ? props.routes.filter((route) => route.notChecked === true) : [];
  const list = (routes: readonly RouteView[], label: string) =>
    routes.length === 0 ? null : (
      <ul className={styles.routes} aria-label={label}>
        {routes.map((route) => (
          <RouteCard key={route.key} route={route} ports={props.ports} selected={props.selected} {...props.extrasOf(route)} onContinue={props.onContinue} />
        ))}
      </ul>
    );
  return (
    <>
      {list(listed, 'Routes')}
      {folded.length === 0 ? null : (
        <details className={styles.unchecked}>
          <summary>{foldedRoutesWords(folded.length, listed.length, props.startName)}</summary>
          {list(folded, 'Routes not checked for this compound')}
        </details>
      )}
    </>
  );
}
