/** The content chat writes several kinds of `cases-*.json`; the route bank runs only its own and names the rest. */
import { describe, expect, it } from 'vitest';
import { caseFileKind } from './case-files';

describe('the kind of a case file', () => {
  it('knows each kind by the fields of its first case', () => {
    expect(caseFileKind([{ id: 'a', from: 'x', to: 'y', expect: 'must_offer' }])).toBe('route');
    expect(caseFileKind([{ id: 'a', name: 'x', smiles: 'C' }])).toBe('name');
    expect(caseFileKind([{ id: 'a', compound: 'x', reagent: 'r', reacts: [], does_not_react: [] }])).toBe('any_compound');
    expect(caseFileKind([{ id: 'a', kind: 'must_distinguish', a: 'x', b: 'y' }])).toBe('distinguish');
    expect(caseFileKind([{ id: 'a', compound: 'x', card: 'c', positions: [2] }])).toBe('direct');
  });
  it('calls anything else a route file, so the route schema refuses it loudly', () => {
    expect(caseFileKind([{ id: 'a', something: 1 }])).toBe('route');
    expect(caseFileKind([])).toBe('route');
    expect(caseFileKind({ id: 'a' })).toBe('route');
    expect(caseFileKind([null])).toBe('route');
  });
});
