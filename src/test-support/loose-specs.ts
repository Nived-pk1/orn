/**
 * RPC call limits for a test about crash recovery (not about the limit itself): each method may take up to the central hang guard, so a busy laptop
 * cannot turn "the new thread is not ready yet" into a TIMEOUT. The app's own limits (`SEARCH_SPECS` and the like) are untouched and are what the
 * tests of the limits themselves still use (docs/TEST_STRATEGY.md §1).
 */
import type { RpcMethodSpecs } from '@/workers/rpc/contracts';
import { HANG_GUARD_MS } from './hang-guard';

export function hangGuardSpecs<Api>(specs: RpcMethodSpecs<Api>): RpcMethodSpecs<Api> {
  const out: Record<string, { idempotent: boolean; timeoutMs: number }> = {};
  for (const [method, spec] of Object.entries(specs as Record<string, { idempotent: boolean; timeoutMs: number }>)) out[method] = { ...spec, timeoutMs: Math.max(spec.timeoutMs, HANG_GUARD_MS) };
  return out as unknown as RpcMethodSpecs<Api>;
}
