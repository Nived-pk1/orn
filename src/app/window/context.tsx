/**
 * The ONE services provider (step 5.1d, E1): React gets the headless services and the few browser actions the window needs from
 * this context, and nowhere else. Components read it with `useApp()`; a test passes fakes.
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { AppServices } from '@/app/services';
import type { InspectorPorts } from '@/features/inspector';
import type { NavigatorPorts } from '@/features/navigator';
import type { PanelsPort, PanelsStore } from '@/ui/state';
import type { EditorEntries } from './editor-entries';
import type { EditorsControllerType } from './editors-api';
import type { TimeFormatter } from './local-time';
import type { DatasetInfo } from './dataset-types';
import type { ReviewUiPort } from './review-ui';
import type { BackupRecord } from './backup-record';
import type { LazyMine } from './my-records-lazy';
import type { OwnData } from './own-data';

/** What the window needs from the services (so a test can fake only these). */
export type WindowServices = Pick<AppServices, 'store' | 'status' | 'flows' | 'saveEverythingNow' | 'retryReplica' | 'retryEngine' | 'search' | 'drafts' | 'routes'> & Partial<Pick<AppServices, 'searchSync' | 'draftChecks' | 'chem' | 'duplicateCheck' | 'assets' | 'persistence' | 'setQuarantinedCount' | 'l4' | 'log'>>;

export type DemoLoad = { readonly ok: true; readonly blob: Blob; readonly fileName: string } | { readonly ok: false; readonly message: string };

export interface AppContextValue {
  readonly services: WindowServices;
  /** The dataset this build ships (the published study dataset or the demo), fetched from this origin. */
  loadDemo(): Promise<DemoLoad>;
  /** Which dataset that is, and what this browser last loaded (studio step E4). Absent: the demo. */
  readonly dataset?: DatasetInfo;
  /** The panels store (inspector width and open state, "Start empty" dismissed), persisted in `uiState`. */
  readonly panels: PanelsStore;
  /** Where the appearance choice (Theme, Reduce motion; step 8.4f) is kept: the `uiState` entry "appearance". The store is made when Settings first opens (lazy); the boot applies the stored values to the page without it. Absent: session only. */
  readonly appearancePort?: PanelsPort;
  /** What the navigator needs (step 5.5a): the store, indexes, layout service, text measurer, UI stores and timers. */
  readonly navigator: NavigatorPorts;
  /** What the inspector needs (step 5.6a): the store, findings, L4 checks, depictions and the UI stores. */
  readonly inspector: InspectorPorts;
  /** Whether the browser holds the visitor's own imported data (step 8.3). Absent: none. */
  readonly ownData?: OwnData;
  /** The last finished backup and the dismissed backup notice (Studio, step 8.4s S4). Absent: none. */
  readonly backup?: BackupRecord;
  /** The starred and the recent records (step 8.4g Part B). Absent: none are kept. */
  readonly mine?: LazyMine;
  /** The Review page's saved choices (7.3a E1). Absent: nothing is kept. */
  readonly reviewUi?: ReviewUiPort;
  /** The injected clock in milliseconds (the export file name's date). Absent: 0, which a test never relies on. */
  nowMs?(): number;
  /** Local time for the words people read (a stored UTC time shown in their zone). Absent: the machine's own zone. */
  formatTime?: TimeFormatter;
  /** The editors' entry points when they are already loaded (a test hands them in; the app loads them after the first paint). */
  readonly editorEntries?: EditorEntries;
  /** The editors' controller when it is already loaded (a test hands it in; the app loads it after the first paint, step 6.9 Z3). */
  readonly editorsController?: EditorsControllerType;
  /** Reloads the page (`location.reload()` in the browser). */
  reload(): void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider(props: { readonly value: AppContextValue; readonly children: ReactNode }) {
  return <AppContext.Provider value={props.value}>{props.children}</AppContext.Provider>;
}

/** The app context, or null outside the provider (a part rendered alone, as the top bar is in its tests). */
export const useAppOptional = (): AppContextValue | null => useContext(AppContext);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (value === null) throw new Error('useApp was called outside the AppProvider');
  return value;
}
