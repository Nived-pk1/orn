/** The Findings page's pure part (step 9.8): the stored L1-L4 findings grouped, counted, filtered and ordered. Findings are derived and never copied. */
import type { Finding, Severity, ValidationLevel } from '@/core/validation/contracts';

export interface FindingFilter {
  readonly severity?: Severity;
  readonly rule?: string;
  readonly kind?: string;
  readonly level?: ValidationLevel;
}

export const SEVERITY_ORDER: readonly Severity[] = ['error', 'review_required', 'warning', 'info'];
export const SEVERITY_WORDS: Readonly<Record<Severity, string>> = { error: 'Error', review_required: 'Needs review', warning: 'Warning', info: 'Note' };
export const LEVEL_WORDS: Readonly<Record<ValidationLevel, string>> = { 1: 'L1 shape', 2: 'L2 references', 3: 'L3 rules', 4: 'L4 chemistry' };

export interface Counted {
  readonly key: string;
  readonly count: number;
}

export interface FindingSummary {
  readonly total: number;
  readonly bySeverity: readonly Counted[];
  readonly byRule: readonly Counted[];
  readonly byKind: readonly Counted[];
}

const tally = (items: readonly string[], order?: readonly string[]): Counted[] => {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  const rank = (key: string): number => (order === undefined ? 0 : order.includes(key) ? order.indexOf(key) : order.length);
  return [...counts].map(([key, count]) => ({ key, count })).sort((a, b) => rank(a.key) - rank(b.key) || b.count - a.count || (a.key < b.key ? -1 : 1));
};

/** Counts over ALL findings (the filters change what is listed, never what the counts say about the data). */
export function summarize(findings: readonly Finding[]): FindingSummary {
  return {
    total: findings.length,
    bySeverity: tally(findings.map((f) => f.severity), SEVERITY_ORDER),
    byRule: tally(findings.map((f) => f.ruleId)),
    byKind: tally(findings.map((f) => f.subject.kind)),
  };
}

export const matches = (finding: Finding, filter: FindingFilter): boolean =>
  (filter.severity === undefined || finding.severity === filter.severity) &&
  (filter.rule === undefined || finding.ruleId === filter.rule) &&
  (filter.kind === undefined || finding.subject.kind === filter.kind) &&
  (filter.level === undefined || finding.level === filter.level);

/** Errors first, then by rule, then by record: a stable order for the same data. */
export function listed(findings: readonly Finding[], filter: FindingFilter): readonly Finding[] {
  const rank = (s: Severity): number => SEVERITY_ORDER.indexOf(s);
  return findings
    .filter((f) => matches(f, filter))
    .sort((a, b) => rank(a.severity) - rank(b.severity) || (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0) || (a.subject.id < b.subject.id ? -1 : a.subject.id > b.subject.id ? 1 : 0) || (a.id < b.id ? -1 : 1));
}
