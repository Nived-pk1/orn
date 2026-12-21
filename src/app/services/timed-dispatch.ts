/** Every command of this tab is timed for Diagnostics > Performance (step 9.9). The store is otherwise the same store. */
import type { StoreHandle } from '@/core/commands';
import { startMark } from '@/ui/perf-marks';

export function timedDispatch(store: StoreHandle): StoreHandle {
  return {
    ...store,
    dispatch(envelope) {
      const end = startMark('commit');
      try {
        return store.dispatch(envelope);
      } finally {
        end();
      }
    },
  };
}
