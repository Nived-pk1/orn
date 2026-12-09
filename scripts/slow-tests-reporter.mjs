// Vitest reporter for `npm test` (load-proof step, 2026-12-09): after the run it prints the 10 slowest tests and lists every test over 5 s as a
// WARNING. It never fails the run: a slow test is something to read, and a hang is caught by the central hang guards (vitest.config.ts).
const WARN_MS = 5_000;
const TOP = 10;

export default class SlowTestsReporter {
  onTestRunEnd(testModules) {
    const rows = [];
    for (const module of testModules) {
      for (const test of module.children.allTests()) {
        const ms = test.diagnostic()?.duration;
        if (typeof ms === 'number') rows.push({ ms, name: test.fullName, file: module.moduleId });
      }
    }
    rows.sort((a, b) => b.ms - a.ms);
    const rel = (file) => file.split('\\').join('/').replace(/^.*\/orn\//, '');
    console.log(`\nslowest ${Math.min(TOP, rows.length)} tests:`);
    for (const row of rows.slice(0, TOP)) console.log(`  ${(row.ms / 1000).toFixed(2).padStart(6)} s  ${rel(row.file)} > ${row.name.slice(0, 110)}`);
    const slow = rows.filter((row) => row.ms > WARN_MS);
    console.log(slow.length === 0 ? `WARNING list: no test took over ${WARN_MS / 1000} s` : `WARNING: ${slow.length} test(s) took over ${WARN_MS / 1000} s (listed, not failing):`);
    if (slow.length > 0) for (const row of slow) console.log(`  ${(row.ms / 1000).toFixed(2).padStart(6)} s  ${rel(row.file)} > ${row.name.slice(0, 110)}`);
  }
}
