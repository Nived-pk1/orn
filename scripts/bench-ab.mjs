#!/usr/bin/env node
// npm run bench:ab -- <commitA> <commitB> [--runs N]   (step 9.10 item 2; docs/RELEASE.md)
// Measures both commits back to back in one session, each from its own git worktree OUTSIDE the repo, and fails (exit 1) only if B is more
// than 20% worse than A on an entry. A is the deployed commit, B the one to release. N passes per side (default 1), taken A B A B, median.
// The worktrees use this repo's node_modules: when a commit's package-lock.json differs from the working tree's, it says so and stops.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareRuns, leftoverTrees, medianRuns, REGRESSION_LIMIT } from './bench-ab-compare.mjs';
import { acquireBenchLock } from './bench-guard.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const USAGE = 'usage: npm run bench:ab -- <commitA> <commitB> [--runs N]';
const args = process.argv.slice(2);
const at = args.indexOf('--runs');
const runs = at === -1 ? 1 : Number(args.splice(at, 2)[1]);
const [commitA, commitB] = args;
if (args.length !== 2 || !Number.isInteger(runs) || runs < 1) {
  console.error(USAGE);
  process.exit(2);
}
const git = (...words) => execFileSync('git', words, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const lock = readFileSync(join(root, 'package-lock.json'), 'utf8').replaceAll('\r\n', '\n').trim();

const trees = [];
function tree(commit) {
  const sha = git('rev-parse', '--verify', `${commit}^{commit}`);
  if (git('show', `${sha}:package-lock.json`).replaceAll('\r\n', '\n') !== lock) throw new Error(`${commit}: its package-lock.json differs from the working tree's`);
  const dir = join(mkdtempSync(join(tmpdir(), 'orn-ab-')), 'tree');
  git('worktree', 'add', '--quiet', '--detach', dir, sha);
  trees.push(dir);
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'), 'junction');
  return { commit, sha, dir };
}

/** The link first: removing a worktree must never reach into the repo's node_modules. */
function drop(dir) {
  const link = join(dir, 'node_modules');
  if (existsSync(link)) unlinkSync(link);
  git('worktree', 'remove', '--force', dir);
  rmSync(join(dir, '..'), { recursive: true, force: true });
}

function measure({ commit, dir }) {
  const done = spawnSync(process.execPath, ['scripts/bench-run-once.mjs'], { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.status !== 0) throw new Error(`${commit}: the benchmark failed\n${done.stderr}`);
  return JSON.parse(done.stdout);
}

const release = acquireBenchLock();
try {
  // under the lock no other run is alive, so an old worktree is one a killed run left
  for (const dir of leftoverTrees(git('worktree', 'list', '--porcelain'))) drop(dir);
  const a = tree(commitA);
  const b = tree(commitB);
  const passes = { a: [], b: [] };
  for (let n = 1; n <= runs; n += 1) {
    console.log(`pass ${n} of ${runs}: A ${a.sha.slice(0, 8)}`);
    passes.a.push(measure(a));
    console.log(`pass ${n} of ${runs}: B ${b.sha.slice(0, 8)}`);
    passes.b.push(measure(b));
  }
  const done = compareRuns(medianRuns(passes.a), medianRuns(passes.b));
  console.log(`compared ${done.compared} entries; only in A: ${done.onlyA.join(', ') || 'none'}; only in B: ${done.onlyB.join(', ') || 'none'}`);
  if (done.worse.length === 0) console.log(`no entry of B is more than ${REGRESSION_LIMIT * 100}% worse than A`);
  for (const one of done.worse) console.error(`  ${one.key}: p99 ${one.a} ms -> ${one.b} ms (+${(one.change * 100).toFixed(1)}%)`);
  if (done.worse.length > 0) process.exitCode = 1;
} catch (error) {
  console.error(`bench:ab: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  for (const dir of trees) drop(dir);
  release();
}
