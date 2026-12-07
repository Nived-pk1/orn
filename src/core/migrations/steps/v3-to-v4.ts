import type { SchemaMigration } from '../contracts';

/**
 * Schema version 3 to 4 (step 9.3). Version 4 adds the record kind `no_reaction_fact` and two OPTIONAL reaction fields (`applicability`,
 * `carbonChange`), so every version 3 record is already a valid version 4 record: the step changes the version number and adds the empty
 * collection. Nothing is inferred and nothing is dropped.
 */
export const migrateV3ToV4: SchemaMigration = {
  from: 3,
  to: 4,
  description: 'new record kind no_reaction_fact; optional limits and carbon change on reactions; no record changes',
  migrate(doc) {
    const records = (typeof doc['records'] === 'object' && doc['records'] !== null ? doc['records'] : {}) as Record<string, unknown>;
    return {
      doc: { ...doc, schemaVersion: 4, records: { ...records, no_reaction_fact: records['no_reaction_fact'] ?? [] } },
      report: { from: 3, to: 4, description: 'schema version 4: "does not react" facts and reaction limits can be stored; no record changed', changedRecordIds: [], notes: [] },
    };
  },
};
