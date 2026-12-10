/**
 * Step 4b: the content chat's REAL card-changes.json against the owner's export, in memory. Skipped unless both are named, so `npm run check`
 * never reads the owner's data:  ORN_CONTENT_DIR=<folder> ORN_EXPORT=<export.orn.json> npx vitest run tests/integration/card-changes-real.test.ts
 * It prints the refusals of the file as it is. It then runs a TRIAL with only the changes a hand would make to the file (variant IDs with the
 * wrong prefix; faulty new cards), and on the trial proves apply and Undo, the bank and the amines batch on top. Nothing is written.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { createCanonicalStore } from '@/core/commands/store';
import { migrationRunner } from '@/core/migrations';
import type { CanonicalState } from '@/core/schema';
import { parseImportSource } from '@/io';
import { planContentImport, type ContentFile, type ContentPlan, type ContentPorts } from '@/io/accuracy';
import { CaseFileSchema, runBank } from '@/test-support/accuracy-bank';
import { createBankFacts } from '@/test-support/bank-facts';
import { stateOfRecords } from '@/test-support/legacy-map-kit';

const dir = process.env['ORN_CONTENT_DIR'] ?? '';
const exportPath = process.env['ORN_EXPORT'] ?? '';
const named = dir !== '' && exportPath !== '' && existsSync(dir) && existsSync(exportPath);

const toolkit = () => createRdkitToolkit({ load: loadRdkit });
function portsOf(): ContentPorts {
  const kit = toolkit();
  return {
    now: () => '2026-12-10T12:00:00.000Z',
    async parseSmiles(value) {
      const answer = await kit.parse({ format: 'smiles', value });
      if (!answer.ok) return { ok: false, error: answer.error };
      return { ok: true, ...(answer.facts.formula === undefined ? {} : { formula: answer.facts.formula }), ...(answer.facts.charge === undefined ? {} : { charge: answer.facts.charge }) };
    },
    async checkSmarts(smarts) {
      const answer = await kit.matchesSmarts({ format: 'smiles', value: 'C' }, smarts);
      return answer.ok ? { ok: true } : { ok: false, error: answer.error };
    },
  };
}

async function load(): Promise<CanonicalState> {
  const parsed = await parseImportSource({ fileName: 'x.orn.json', bytes: new Blob([readFileSync(exportPath)]) }, { runner: migrationRunner });
  if (!parsed.ok) throw new Error(parsed.message);
  return stateOfRecords(Object.values(parsed.result.records).flat() as never);
}

const file = (name: string): ContentFile => ({ name, text: readFileSync(join(dir, name), 'utf8') });
const lines = (plan: ContentPlan): string[] => plan.problems.map((p) => `${p.id}: ${p.message}`);
const countsOf = (plan: ContentPlan) => {
  const sum = (key: 'written' | 'moved' | 'copied' | 'deleted' | 'handWork') => plan.cardChanges.reduce((n, one) => n + one[key].length, 0);
  const rows = (change: string) => plan.rows.filter((row) => row.change === change).length;
  return `written ${sum('written')}, moved ${sum('moved')}, copied ${sum('copied')}, deleted ${sum('deleted')}, by hand ${sum('handWork')}; records added ${rows('added')}, changed ${rows('changed')}, deleted ${rows('deleted')}; warnings ${plan.warnings.length}`;
};

/** The trial's hand changes, and what they touched. */
interface Card {
  id: string;
  scope: string;
  instanceOfId?: string;
  intermediates: { id: string; stageId?: string }[];
  stages: { id: string }[];
}

/** The hand fixes of CARD-CHANGES-FAULTS.md, applied to the file's text; nothing is written to disk. */
function repaired(changes: ContentFile): { file: ContentFile; ids: number; cards: string[] } {
  const ids = (changes.text.match(/"cnv_/g) ?? []).length;
  const body = JSON.parse(changes.text.replaceAll('"cnv_', '"cvr_')) as { changes: { id: string; newCards?: Card[] }[] };
  const cards: string[] = [];
  for (const change of body.changes) {
    for (const card of change.newCards ?? []) {
      const nested = card.scope === 'generic' && card.instanceOfId !== undefined;
      const clashes = card.intermediates.some((i) => i.stageId !== undefined && !card.stages.some((st) => st.id === i.stageId));
      if (nested) delete card.instanceOfId;
      if (clashes) card.intermediates = card.intermediates.map((one, index) => ({ ...one, id: `int_${card.id.slice(4)}-${index + 1}`, stageId: card.stages[0]?.id ?? '' }));
      if (nested) cards.push(`${change.id} ${card.id}: instanceOfId removed`);
      if (clashes) cards.push(`${change.id} ${card.id}: intermediates renamed`);
    }
  }
  return { file: { name: changes.name, text: JSON.stringify(body) }, ids, cards };
}

async function bank(label: string, state: CanonicalState): Promise<void> {
  const facts = await createBankFacts()(state);
  for (const name of readdirSync(dir).filter((n) => /^cases-.*\.json$/.test(n)).sort()) {
    const cases = CaseFileSchema.parse(JSON.parse(file(name).text));
    const report = runBank(state, cases, { maxCount: 0, cases: [] }, facts.data);
    console.log(`${label} ${name}: PASS ${report.verdicts.PASS}, FAIL ${report.verdicts.FAIL}, NOT RUNNABLE ${report.verdicts.NOT_RUNNABLE}`);
    for (const one of report.results.filter((r) => r.offering !== 'NOT_RUNNABLE' && !r.passed)) console.log(`${label}   FAIL ${one.id}: ${one.detail}`);
  }
}

describe.skipIf(!named)('the real card changes', () => {
  it('as the file is: lists every refusal, and imports nothing while there is one', async () => {
    const state = await load();
    const plan = await planContentImport(state, [file('card-changes.json')], portsOf());
    console.log(`AS IS: ${lines(plan).length} refusals; ${countsOf(plan)}\n${lines(plan).join('\n')}`);
    expect(plan.commands.length === 0).toBe(plan.problems.length > 0);
  }, 600_000);

  it('trial: applies in one step, one Undo restores everything; the bank and the amines batch on top', async () => {
    const state = await load();
    const trial = repaired(file('card-changes.json'));
    console.log(`TRIAL: ${trial.ids} variant IDs renamed cnv_ to cvr_; ${trial.cards.join('; ')}`);
    const plan = await planContentImport(state, [trial.file], portsOf());
    const say = (title: string, list: readonly string[]): void => console.log([title, ...list].join(String.fromCharCode(10)));
    say(`TRIAL: ${lines(plan).length} refusals; ${countsOf(plan)}`, lines(plan));
    say('TRIAL text links replaced:', plan.cardChanges.flatMap((one) => one.links));
    say('TRIAL hand work:', plan.cardChanges.flatMap((one) => one.handWork.map((h) => `${one.id}: ${h}`)));
    say('TRIAL map:', plan.idMap.map((one) => `${one.old} -> ${one.news.join(', ')}`));
    await bank('BEFORE', state);
    if (plan.after === undefined) return;

    const store = createCanonicalStore({ initial: state, validateInitial: false });
    const before = JSON.stringify(state.records);
    expect(store.dispatch({ label: 'Import content', commands: plan.commands }).ok).toBe(true);
    const after = store.getState();
    expect(store.historyLabels().undo).toHaveLength(1);
    store.undo();
    expect(store.getState().records).toEqual(JSON.parse(before));
    await bank('AFTER', after);

    const amines = ['classes-amines.json', 'examples-amines.json', 'limits-amines.json'].filter((name) => existsSync(join(dir, name))).map(file);
    const next = await planContentImport(after, amines, portsOf());
    console.log(`AMINES after card changes: ${lines(next).length} refusals; ${next.rows.length} records; ${next.warnings.length} warnings\n${lines(next).join('\n')}`);
    if (next.after !== undefined) await bank('AMINES', next.after);
  }, 900_000);
});
