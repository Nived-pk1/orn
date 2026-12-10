/**
 * Step 4b: the content chat's REAL card-changes.json against the owner's export, in memory. Skipped unless both are named, so `npm run check`
 * never reads the owner's data:  ORN_CONTENT_DIR=<folder> ORN_EXPORT=<export.orn.json> npx vitest run tests/integration/card-changes-real.test.ts
 * It prints the refusals of the file as it is. It then runs a TRIAL with only the changes a hand would make to clear the two known kinds of
 * refusal (variant IDs with the wrong prefix; text links to the cards that go; faulty new cards), and on the trial proves apply and Undo, the
 * bank and the amines batch on top. Nothing is written.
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
  intermediates: { stageId?: string }[];
  stages: { id: string }[];
}

function repaired(state: CanonicalState, changes: ContentFile): { state: CanonicalState; file: ContentFile; ids: number; links: number; cards: number } {
  const ids = (changes.text.match(/"cnv_/g) ?? []).length;
  const renamed = changes.text.replaceAll('"cnv_', '"cvr_');
  const retired = new Set<string>((JSON.parse(renamed) as { retiredCards: string[] }).retiredCards);
  let links = 0;
  const words = (text: string): string =>
    text.replace(/\[\[(rxn_[a-z0-9-]+)(?:\|[^\]"]*)?\]\]/g, (whole, id: string) => {
      if (!retired.has(id)) return whole;
      links += 1;
      return id.slice(4);
    });
  const records = JSON.parse(words(JSON.stringify(state.records))) as CanonicalState['records'];
  const body = JSON.parse(words(renamed)) as { changes: { newCards?: Card[] }[] };
  let cards = 0;
  for (const card of body.changes.flatMap((c) => c.newCards ?? [])) {
    // the content faults the first trial found: a general card that is itself an instance, and intermediates with IDs or stages of another card
    const nested = card.scope === 'generic' && card.instanceOfId !== undefined;
    const clashes = card.intermediates.some((i) => i.stageId !== undefined && !card.stages.some((st) => st.id === i.stageId));
    if (nested) delete card.instanceOfId;
    if (clashes) card.intermediates = [];
    if (nested || clashes) cards += 1;
  }
  return { state: { meta: state.meta, records }, file: { name: changes.name, text: JSON.stringify(body) }, ids, links, cards };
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
    const trial = repaired(await load(), file('card-changes.json'));
    console.log(`TRIAL: ${trial.ids} variant IDs renamed cnv_ to cvr_, ${trial.links} text links to retired cards written as words, ${trial.cards} new cards mended`);
    const plan = await planContentImport(trial.state, [trial.file], portsOf());
    console.log(`TRIAL: ${lines(plan).length} refusals; ${countsOf(plan)}\n${lines(plan).join('\n')}`);
    console.log(`TRIAL hand work:\n${plan.cardChanges.flatMap((one) => one.handWork.map((h) => `${one.id}: ${h}`)).join('\n')}`);
    console.log(`TRIAL map:\n${plan.idMap.map((one) => `${one.old} -> ${one.news.join(', ')}`).join('\n')}`);
    await bank('BEFORE', trial.state);
    if (plan.after === undefined) return;

    const store = createCanonicalStore({ initial: trial.state, validateInitial: false });
    const before = JSON.stringify(trial.state.records);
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
