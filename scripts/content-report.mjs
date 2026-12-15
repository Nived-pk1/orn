// The words of CHECK-REPORT.md (step 4a): plain, grouped by file, one line per problem with the record ID.

/** What a file holds that docs/content/ACCURACY_IMPORT_FORMAT.md did not describe before 2026-12-08. */
function shapeNotes(file) {
  let value;
  try {
    value = JSON.parse(file.text);
  } catch {
    return [];
  }
  if (/^cases-/.test(file.name)) return ['test cases (docs: data/accuracy), not content: not imported'];
  if (Array.isArray(value)) return [`a bare list of ${value.length} "does not react" facts (now described: accepted as that and nothing else)`];
  const notes = [`holds: ${['classes', 'species', 'memberships', 'reactions', 'limits', 'carbonChange', 'noReactionFacts'].filter((k) => value[k]?.length).map((k) => `${value[k].length} ${k}`).join(', ') || 'nothing'}`];
  const added = [];
  if ('chapter' in value || 'note' in value) added.push('the file wrapper with "chapter" and "note"');
  if (value.limits?.some((entry) => entry.review !== undefined)) added.push('"review" beside a reaction\'s limits (its reasons are kept; the reaction keeps its lifecycle and always becomes review_required)');
  if (value.reactions?.length) added.push('a "reactions" list of whole records');
  if (added.length > 0) notes.push(`not described before: ${added.join('; ')} (now described)`);
  return notes;
}

const line = (p) => `- \`${p.id}\`: ${p.message}`;

const PARTS = [['written', 'written'], ['moved', 'moved'], ['copied', 'copied'], ['deleted', 'deleted'], ['handWork', 'by hand'], ['links', 'text links replaced']];

/** A card-changes file: what each change would do (as far as its sound entries go), and the old card to new cards map. */
function cardSection(plan) {
  if (plan.cardChanges.length === 0) return [];
  const count = (key) => plan.cardChanges.reduce((n, one) => n + one[key].length, 0);
  return [
    '',
    `Card changes: written ${count('written')}, moved ${count('moved')}, copied ${count('copied')}, deleted ${count('deleted')}, by hand ${count('handWork')}, records with replaced text links ${count('links')}${plan.problems.length > 0 ? ' (REFUSED as it stands: this is what the sound entries would do)' : ''}`,
    ...plan.cardChanges.flatMap((one) => [`- ${one.id} (${one.op})`, ...PARTS.filter(([key]) => one[key].length > 0).map(([key, word]) => `  - ${word}: ${one[key].join('; ')}`)]),
    '',
    `Old card to new cards (${plan.idMap.length}):`,
    ...plan.idMap.map((one) => `- \`${one.old}\` → ${one.news.map((id) => `\`${id}\``).join(', ')}`),
  ];
}

function fileSection(done, file) {
  const { plan } = done.alone.find((a) => a.file === file.name);
  const out = [`### ${file.name}`, ...shapeNotes(file).map((n) => `- ${n}`)];
  if (plan.leftOut.length > 0) return out;
  out.push(`- checked alone: ${plan.rows.length} records clean, ${plan.problems.length} problem(s), ${plan.warnings.length} warning(s)`);
  const together = done.together.problems.filter((p) => p.file === file.name);
  if (together.length > 0) out.push('', `Problems (with every file chosen): ${together.length}`, ...together.map(line));
  const only = plan.problems.filter((p) => !together.some((t) => t.id === p.id && t.message === p.message));
  if (only.length > 0) out.push('', `Problems only when this file is imported without the others: ${only.length}`, ...only.map(line));
  const warnings = done.together.warnings.concat(plan.warnings).filter((p, i, all) => p.file === file.name && all.findIndex((q) => q.id === p.id && q.message === p.message) === i);
  if (warnings.length > 0) out.push('', `Warnings (they do not block): ${warnings.length}`, ...warnings.map(line));
  const frozen = done.frozen.filter((p) => p.file === file.name);
  if (frozen.length > 0) out.push('', `Frozen-file warnings (an imported file is not edited): ${frozen.length}`, ...frozen.map(line));
  return [...out, ...cardSection(plan)];
}

/** Limits written as a structure condition: kept, but nothing answers them until design step 3. */
function smartsLimits(files) {
  return files.flatMap((file) => {
    let value;
    try {
      value = JSON.parse(file.text);
    } catch {
      return [];
    }
    return (Array.isArray(value?.limits) ? value.limits : []).flatMap((entry) =>
      (entry.applicability?.limits ?? []).filter((l) => l.when?.smarts !== undefined).map((l) => ({ id: l.id, reactionId: entry.reactionId })),
    );
  });
}

function missingFamilies(problems) {
  const uses = new Map();
  for (const p of problems) {
    const id = /class (cls_[a-z0-9-]+) does not exist/.exec(p.message)?.[1];
    if (id !== undefined) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  return [...uses].sort().map(([id, n]) => `- \`${id}\`: named ${n} time(s)`);
}

function bankSection(bank) {
  const out = [`### ${bank.file}`];
  if (bank.other !== undefined) return [...out, `- not run by the route bank: ${bank.other}`];
  if (bank.problems.length > 0) return [...out, ...bank.problems.map((p) => `- shape: ${p}`)];
  const count = (r) => `PASS ${r.verdicts.PASS}, FAIL ${r.verdicts.FAIL}, NOT RUNNABLE ${r.verdicts.NOT_RUNNABLE}`;
  const c = bank.before.counts;
  out.push(`- on the export as it is: ${count(bank.before)}`);
  out.push(`- how the routes are offered now: not offered ${c.CLEAN}, offered only as "not checked" ${c.MARKED}, offered as fine ${c.WRONG}`);
  out.push('- a "must not offer" case also passes when the route is only offered as "not checked": that is why so many pass before any limit exists');
  if (bank.after !== undefined) out.push(`- after importing the files that are clean: ${count(bank.after)}`);
  if (bank.checked !== undefined) out.push(`- after importing, with the structure checks (design step 3): ${count(bank.checked)}`);
  const offered = (r) => `not offered ${r.counts.CLEAN}, only as "not checked" ${r.counts.MARKED}, as fine ${r.counts.WRONG}`;
  if (bank.after !== undefined) out.push(`- routes asked about, after importing: ${offered(bank.after)}`);
  if (bank.checked !== undefined) out.push(`- routes asked about, with the structure checks: ${offered(bank.checked)}`);
  out.push('', '| case | now | how offered | why | after the clean files | with structure checks |', '|---|---|---|---|---|---|');
  const word = (r) => (r.offering === 'NOT_RUNNABLE' ? 'NOT RUNNABLE' : r.passed ? 'PASS' : 'FAIL');
  for (const r of bank.before.results) {
    const later = bank.after?.results.find((x) => x.id === r.id);
    const checked = bank.checked?.results.find((x) => x.id === r.id);
    out.push(`| ${r.id} | ${word(r)} | ${r.offering === 'NOT_RUNNABLE' ? '' : r.offering} | ${r.detail} | ${later === undefined ? '' : word(later)} | ${checked === undefined ? '' : word(checked) + (checked.passed || checked.offering === 'NOT_RUNNABLE' ? '' : `: ${checked.detail}`)} |`);
  }
  return out;
}

export function reportText(done, { exportFile }) {
  const { together } = done;
  const bad = together.examples.filter((e) => !e.qualifies);
  const summary = [
    `export: ${done.records} records, ${done.quarantined} quarantined`,
    `files: ${done.files.length} (${together.leftOut.length} test-case files left out of the import)`,
    `with every content file chosen: ${together.rows.length} records clean, ${together.problems.length} problem(s), ${together.warnings.length} warning(s)`,
    `importable as they stand: ${done.usable.length > 0 ? `${done.usable.join(', ')} (${done.usableRows} records)` : 'none'}`,
    `frozen-file warnings: ${done.frozen.length}`,
    `examples: ${together.examples.length}, of which ${bad.length} do not qualify under the narrowing rule`,
    `limits with a condition (warn only, never hide a route): ${together.conditions.length}`,
    `limits written as SMARTS (answered by the structure checks of design step 3): ${smartsLimits(done.files).length}; patterns that could not be read: ${done.facts?.problems.length ?? 0}`,
    ...done.banks.map((b) => {
      if (b.other !== undefined) return `${b.file}: not run by the route bank (${b.other})`;
      if (b.before === undefined) return `${b.file}: wrong shape`;
      const triple = (r) => (r === undefined ? '-' : `${r.verdicts.PASS}/${r.verdicts.FAIL}/${r.verdicts.NOT_RUNNABLE}`);
      return `${b.file} (pass/fail/not runnable): export alone ${triple(b.before)}; with the content ${triple(b.after)}; with the content and structure checks ${triple(b.checked)}`;
    }),
  ];
  const text = [
    '# Content check report',
    '',
    `Made by \`npm run content:check\` against \`${exportFile.split(/[\\/]/).pop()}\`. Nothing was changed. The shape: docs/content/ACCURACY_IMPORT_FORMAT.md.`,
    'The Markdown files (*.md) are not read by the checker or the importer: anything only written there (the proposed families, the fixes) is not in the app.',
    '',
    '## Counts',
    ...summary.map((s) => `- ${s}`),
    '',
    '## Families the files name that do not exist',
    'Each needs an entry in a "classes" list (they are only in the Markdown tables now).',
    ...missingFamilies(together.problems),
    '',
    '## By file',
    ...done.files.filter((f) => !/^cases-/.test(f.name)).flatMap((f) => ['', ...fileSection(done, f)]),
    '',
    '## Named examples: can each count against a wrong product?',
    'An example qualifies when it uses everything its general reaction lists beside the compound.',
    '',
    `Qualify (${together.examples.length - bad.length}):`,
    ...together.examples.filter((e) => e.qualifies).map((e) => `- \`${e.id}\`: ${e.name}`),
    '',
    `Do NOT qualify (${bad.length}):`,
    ...bad.map((e) => `- \`${e.id}\` (${e.name}): ${e.why}`),
    '',
    '## Limits with a condition',
    'A limit with a condition only warns. It never hides a route.',
    ...together.conditions.map((c) => `- \`${c.limitId}\` on \`${c.reactionId}\`: "${c.condition}"`),
    '',
    '## Limits written as a structure condition (SMARTS)',
    'The structure checks of design step 3 answer them. Until step 3 is live in the app they neither hide nor warn there.',
    ...smartsLimits(done.files).map((l) => `- \`${l.id}\` on \`${l.reactionId}\``),
    '',
    '## Test bank (baseline)',
    ...done.banks.flatMap((b) => ['', ...bankSection(b)]),
    '',
  ].join('\n');
  return { text, summary };
}
