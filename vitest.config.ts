import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

/**
 * Resource limit, not an assertion: Vitest's default (one worker per core) lets heavy tests time out under load on the
 * reference workstation, so `npm run check` runs at most 4 workers. Override with ORN_TEST_WORKERS (docs/TEST_STRATEGY.md §1).
 */
function testWorkers(): number {
  const raw = process.env.ORN_TEST_WORKERS;
  if (raw === undefined || raw === '') return 4;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error(`ORN_TEST_WORKERS must be a positive integer, got "${raw}"`);
  return n;
}

/**
 * Test files that start a real worker_threads thread (the *-threads files and the crash-recovery file). They run as their own serial
 * project, after the rest of the suite, so they never compete with it for the CPU (a resource arrangement, not an assertion change;
 * docs/TEST_STRATEGY.md §1).
 */
const REAL_THREAD_FILES = ['tests/integration/*-threads.test.ts', 'tests/integration/worker-crash-recovery.test.ts'];
const ALL_TESTS = ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'];
// tests/timing holds the wall-clock budget assertions: `npm run test:timing` only (docs/TEST_STRATEGY.md §1).
/**
 * Step T (T2): the pure folders have no DOM, no globals and injected clocks and IDs by rule (CLAUDE.md §5), so their test files share one module graph per
 * worker (`isolate: false`): each file no longer pays its own import of the core. None of these files uses jsdom (checked: no `vitest-environment` pragma in them).
 */
const PURE_TESTS = ['src/core/**/*.test.ts', 'src/io/**/*.test.ts', 'src/layout/**/*.test.ts', 'src/search/**/*.test.ts', 'src/chem/**/*.test.ts'];
const EXCLUDED = ['tests/e2e/**', 'tests/timing/**', 'node_modules/**'];

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // UI tests opt into a DOM per file with `// @vitest-environment jsdom` (jsdom is added in Phase 5).
      environment: 'node',
      // HANG GUARDS, one central value each (reviewer amendment 2026-12-09, docs/TEST_STRATEGY.md §1): they catch a hang, they never measure speed. No test sets its own.
      // Speed budgets live in tests/timing and tests/perf and run only in `npm run check:speed`. Testing Library waits use the same 30 s (src/test-support/window-setup.ts).
      testTimeout: 60_000,
      hookTimeout: 60_000,
      benchmark: { include: ['tests/perf/**/*.bench.ts'] },
      restoreMocks: true,
      maxWorkers: testWorkers(),
      // File order must not depend on an earlier run: no results cache (Vitest would otherwise run last time's failures first).
      cache: false,
      projects: [
        { extends: true, test: { name: 'main', include: ALL_TESTS, exclude: [...EXCLUDED, ...REAL_THREAD_FILES, ...PURE_TESTS], setupFiles: ['src/test-support/window-setup.ts'] } },
        { extends: true, test: { name: 'pure', include: PURE_TESTS, exclude: EXCLUDED, isolate: false } },
        { extends: true, test: { name: 'real-threads', include: REAL_THREAD_FILES, exclude: EXCLUDED, fileParallelism: false, maxWorkers: 1, sequence: { groupOrder: 1 } } },
      ],
      // Targets: src/core >= 90% lines, >= 85% branches; src/persistence, src/io, src/workers, src/chem, src/layout, src/search >= 80% lines (services, TEST_STRATEGY §1; the last three from step 4.6), src/app/services >= 80% lines (step 5.1a).
      // Enforced by npm run test:coverage only, not by npm run check.
      coverage: {
        provider: 'v8',
        thresholds: { 'src/core/**': { lines: 90, branches: 85 }, 'src/persistence/**': { lines: 80 }, 'src/io/**': { lines: 80 }, 'src/workers/**': { lines: 80 }, 'src/chem/**': { lines: 80 }, 'src/layout/**': { lines: 80 }, 'src/search/**': { lines: 80 }, 'src/app/services/**': { lines: 80 }, 'src/render/scene/**': { lines: 80 }, 'src/render/svg/**': { lines: 80 }, 'src/render/viewport/**': { lines: 80 } },
      },
    },
  }),
);
