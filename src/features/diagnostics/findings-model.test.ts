import { describe, expect, it } from 'vitest';
import type { Finding } from '@/core/validation/contracts';
import { listed, summarize } from './findings-model';

const f = (id: string, ruleId: string, severity: Finding['severity'], kind: string, subject: string, level: Finding['level'] = 3): Finding => ({ id, ruleId, level, severity, subject: { kind, id: subject } as never, message: id, related: [] });
const all = [f('a', 'RXN-004', 'warning', 'reaction', 'rxn_b'), f('b', 'REF-001', 'error', 'reaction', 'rxn_a', 2), f('c', 'SCHEMA', 'error', 'species', 'spc_a', 1), f('d', 'RXN-004', 'info', 'reaction', 'rxn_a'), f('e', 'CHEM-001', 'review_required', 'species', 'spc_b', 4)];

describe('findings model', () => {
  it('counts every finding by severity (errors first), rule and record kind', () => {
    const s = summarize(all);
    expect(s.total).toBe(5);
    expect(s.bySeverity.map((c) => `${c.key}:${c.count}`)).toEqual(['error:2', 'review_required:1', 'warning:1', 'info:1']);
    expect(s.byRule[0]).toEqual({ key: 'RXN-004', count: 2 });
    expect(s.byKind.map((c) => c.key)).toEqual(['reaction', 'species']);
  });
  it('filters by severity, rule, kind and level together, and lists errors first in a stable order', () => {
    expect(listed(all, {}).map((x) => x.id)).toEqual(['b', 'c', 'e', 'a', 'd']);
    expect(listed(all, { rule: 'RXN-004', severity: 'info' }).map((x) => x.id)).toEqual(['d']);
    expect(listed(all, { kind: 'species' }).map((x) => x.id)).toEqual(['c', 'e']);
    expect(listed(all, { level: 2 }).map((x) => x.id)).toEqual(['b']);
    expect(listed([...all].reverse(), {})).toEqual(listed(all, {}));
  });
  it('does not change the input', () => {
    const copy = [...all];
    listed(all, {});
    expect(all).toEqual(copy);
  });
});
