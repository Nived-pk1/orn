/**
 * The one wait limit of the unit and integration tests: a HANG GUARD, never a speed budget (docs/TEST_STRATEGY.md §1). It catches a wait that never
 * ends and is long enough that an owner using the laptop (a video, a call) cannot make a correct test fail. Testing Library's `findBy*` and
 * `waitFor` use the same value (`window-setup.ts`); `vi.waitFor` has no global switch, so its calls pass `HANG_GUARD_WAIT`.
 */
export const HANG_GUARD_MS = 30_000;
export const HANG_GUARD_WAIT = { timeout: HANG_GUARD_MS } as const;
