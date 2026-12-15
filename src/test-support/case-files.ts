/**
 * Which kind of case file this is. The content chat writes all of them as `cases-*.json`; each kind has its own runner, and a runner names
 * the files it does not run. An unknown shape counts as a route file, so the route schema refuses it instead of it being passed over.
 */
export type CaseKind = 'route' | 'name' | 'any_compound' | 'distinguish' | 'direct';

export function caseFileKind(raw: unknown): CaseKind {
  const first: unknown = Array.isArray(raw) ? raw[0] : undefined;
  if (typeof first !== 'object' || first === null || 'from' in first) return 'route';
  if ('smiles' in first && 'name' in first) return 'name';
  if ('reacts' in first) return 'any_compound';
  if ('kind' in first && first.kind === 'must_distinguish') return 'distinguish';
  if ('positions' in first) return 'direct';
  return 'route';
}
