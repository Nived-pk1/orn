// The work of `npm run content:check` (step 4a), after tsx is registered: the plans and the case runs. No file is read or written here.
export async function checkFolder(files, exportBytes) {
  const { migrationRunner } = await import('../src/core/migrations/index.ts');
  const { parseImportSource } = await import('../src/io/index.ts');
  const { planContentImport, frozenWarnings } = await import('../src/io/accuracy/index.ts');
  const { createRdkitToolkit, loadRdkit } = await import('../src/chem/index.ts');
  const { stateOfRecords } = await import('../src/test-support/legacy-map-kit.ts');
  const { CaseFileSchema, runBank } = await import('../src/test-support/accuracy-bank.ts');

  const parsed = await parseImportSource({ fileName: 'x.orn.json', bytes: new Blob([exportBytes]) }, { runner: migrationRunner });
  if (!parsed.ok) return { ok: false, message: parsed.message };
  const records = Object.values(parsed.result.records).flat();
  const state = stateOfRecords(records);

  const toolkit = createRdkitToolkit({ load: loadRdkit });
  const { createBankFacts } = await import('../src/test-support/bank-facts.ts');
  const bankFacts = createBankFacts();
  const ports = {
    chemFacts: async (value) => (await bankFacts(value)).data,
    now: () => new Date().toISOString(),
    parseSmiles: async (value) => {
      const answer = await toolkit.parse({ format: 'smiles', value });
      return answer.ok ? { ok: true, formula: answer.facts.formula, charge: answer.facts.charge } : { ok: false, error: answer.error };
    },
    checkSmarts: async (smarts) => {
      const answer = await toolkit.matchesSmarts({ format: 'smiles', value: 'C' }, smarts);
      return answer.ok ? { ok: true } : { ok: false, error: answer.error };
    },
  };

  const together = await planContentImport(state, files, ports);
  const alone = [];
  for (const file of files) alone.push({ file: file.name, plan: await planContentImport(state, [file], ports) });
  // the largest set that imports as it stands: drop the files with a problem until none has one
  let usable = files.filter((file) => alone.find((a) => a.file === file.name).plan.leftOut.length === 0);
  let plan = await planContentImport(state, usable, ports);
  while (plan.problems.length > 0) {
    const bad = new Set(plan.problems.map((p) => p.file));
    const next = usable.filter((file) => !bad.has(file.name));
    if (next.length === usable.length) break;
    usable = next;
    plan = await planContentImport(state, usable, ports);
  }

  const facts = plan.after === undefined ? undefined : await bankFacts(plan.after);
  const { caseFileKind } = await import('../src/test-support/case-files.ts');
  const banks = [];
  for (const file of files.filter((f) => /^cases-.*\.json$/.test(f.name))) {
    const raw = JSON.parse(file.text);
    const kind = caseFileKind(raw);
    if (kind !== 'route') {
      banks.push({ file: file.name, problems: [], other: `${kind}, ${raw.length} cases` });
      continue;
    }
    const cases = CaseFileSchema.safeParse(raw);
    if (!cases.success) {
      banks.push({ file: file.name, problems: cases.error.issues.slice(0, 20).map((i) => `${i.path.join('.')}: ${i.message}`) });
      continue;
    }
    const known = { maxCount: 0, cases: [] };
    banks.push({ file: file.name, problems: [], before: runBank(state, cases.data, known), after: plan.after === undefined ? undefined : runBank(plan.after, cases.data, known), checked: plan.after === undefined ? undefined : runBank(plan.after, cases.data, known, facts.data) });
  }
  return { ok: true, frozen: frozenWarnings(state, files), files, records: records.length, quarantined: parsed.result.quarantined.length, together, alone, usable: plan.commands.length > 0 ? usable.map((f) => f.name) : [], usableRows: plan.commands.length, banks, facts };
}
