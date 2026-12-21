/** Step 9.13: the rule table's strict schema, the card-and-side gate, the code reader and the words. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ReadonlyIndexes } from '../indexes/contracts';
import type { CanonicalState } from '../schema';
import { takesTheRing } from './applies';
import { DirectingAppliesSchema, DirectingRulesSchema } from './rules';
import { smilesGraph, MAX_SMILES_LENGTH } from './smiles-graph';
import { ringWordsOf } from './words';

const read = (name: string): Record<string, unknown> => JSON.parse(readFileSync(join(process.cwd(), 'data/rules', name), 'utf8')) as Record<string, unknown>;
const table = read('eas-directing.json');
const applies = DirectingAppliesSchema.parse(read('eas-directing.applies.json'));
const rules = DirectingRulesSchema.parse(table);

describe('the rule table schema', () => {
  it('reads the committed files', () => {
    expect(rules.rules.length).toBeGreaterThan(20);
    expect(applies.ringReactantClassIds.length).toBeGreaterThan(0);
  });

  it.each([
    ['an unknown key in the file', { ...table, extra: 1 }],
    ['an unknown key in a rule', { ...table, rules: [{ ...rules.rules[0], extra: 1 }] }],
    ['a rule with no page', { ...table, rules: [{ ...rules.rules[0], page: undefined }] }],
    ['a director that is not one of two', { ...table, rules: [{ ...rules.rules[0], director: 'para' }] }],
    ['two rules with one id', { ...table, rules: [rules.rules[0], rules.rules[0]] }],
    ['another schema version', { ...table, schemaVersion: 2 }],
  ])('refuses %s', (_name, broken) => {
    expect(DirectingRulesSchema.safeParse(broken).success).toBe(false);
  });

  it('refuses an unknown key in the card list', () => {
    expect(DirectingAppliesSchema.safeParse({ ...applies, names: [] }).success).toBe(false);
  });
});

describe('which card and which side of it', () => {
  const state = (scope: string, type: string, classIds: readonly string[]): CanonicalState =>
    ({
      records: {
        reaction: { r: { id: 'r', scope, reactionTypes: [{ conceptId: type }], participants: [{ role: 'reactant', ref: { kind: 'class', id: 'cls_arenes' } }, { role: 'reactant', ref: { kind: 'class', id: 'cls_haloalkanes' } }] } },
        species: { s: { id: 's', classIds } },
      },
    }) as unknown as CanonicalState;
  const indexes = { classAncestors: (id: string) => (id === 'cls_alkylarenes' ? ['cls_arenes'] : []) } as unknown as ReadonlyIndexes;
  const eas = applies.reactionTypeConceptIds[0] as string;
  const asked = (s: CanonicalState): boolean => takesTheRing(s, indexes, applies, 'r', 's');

  it('a general card of the kind, for a compound of the ring family or a family under it', () => {
    expect(asked(state('generic', eas, ['cls_arenes']))).toBe(true);
    expect(asked(state('generic', eas, ['cls_alkylarenes']))).toBe(true);
  });

  it('never for a compound that could also be the other reactant', () => {
    expect(asked(state('generic', eas, ['cls_arenes', 'cls_haloalkanes']))).toBe(false);
  });

  it('never for the other reactant, a card about one compound, or another kind of reaction', () => {
    expect(asked(state('generic', eas, ['cls_haloalkanes']))).toBe(false);
    expect(asked(state('specific', eas, ['cls_arenes']))).toBe(false);
    expect(asked(state('generic', 'cpt_other', ['cls_arenes']))).toBe(false);
    expect(takesTheRing(state('generic', eas, ['cls_arenes']), indexes, applies, 'missing', 's')).toBe(false);
  });
});

describe('the code reader', () => {
  it('reads branches, ring closures, brackets and aromatic bonds, with where each atom stands', () => {
    const graph = smilesGraph('O=[N+]([O-])c1ccc(Cl)cc1');
    expect(graph?.atoms.map((a) => a.element)).toEqual(['O', 'N', 'O', 'C', 'C', 'C', 'C', 'Cl', 'C', 'C']);
    expect(graph?.bonds).toHaveLength(10);
    expect(graph?.bonds.filter((b) => b.order === 1.5)).toHaveLength(6);
  });

  it.each(['', 'c1ccccc', 'C(C', 'C)', 'CX', '1CC', 'C'.repeat(MAX_SMILES_LENGTH + 1)])('answers nothing for "%s"', (code) => {
    expect(smilesGraph(code)).toBeUndefined();
  });
});

describe('the words', () => {
  const rule = rules.rules.find((one) => one.id === 'eas-alkyl') as (typeof rules.rules)[number];

  it('positions, how they are counted, the crowded one, and each row once with its page', () => {
    const words = ringWordsOf({ kind: 'positions', positions: [4, 6], crowded: [2], groups: [{ locant: 1, rules: [rule], shape: 'a' }, { locant: 3, rules: [rule], shape: 'a' }], ringAtoms: [0, 1, 2, 3, 4, 5], rings: 1 });
    expect(words?.lines).toEqual(['On the ring positions 4 and 6.', 'Counting: position 1 has the group of the row "-R (alkyl)" and position 3 has the group of the row "-R (alkyl)".', 'Crowded, between two groups: position 2.']);
    expect(words?.sources).toEqual(['-R (alkyl): ortho and para directing, weak activating (Allen aromatic compounds PDF p.17)']);
  });

  it('not sure says why; nothing to say gives no words', () => {
    expect(ringWordsOf({ kind: 'not_sure', reason: 'group_not_in_table' })?.lines).toEqual(['Not sure: a group on the ring is not in the rule table.']);
    expect(ringWordsOf({ kind: 'none' })).toBeUndefined();
  });
});
