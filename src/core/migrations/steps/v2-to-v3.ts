import type { SchemaMigration } from '../contracts';

/**
 * Schema version 2 to 3 (step 8.5h B4; ADR-047). Version 3 adds one OPTIONAL field, `asset.attachedTo[].asDrawing` (this picture stands in
 * for the computer drawing of that species), so every version 2 document is already a valid version 3 document: the step changes the
 * version number and nothing else. No picture becomes a drawing by migrating.
 */
export const migrateV2ToV3: SchemaMigration = {
  from: 2,
  to: 3,
  description: 'asset attachments gain optional asDrawing; no record changes',
  migrate(doc) {
    return {
      doc: { ...doc, schemaVersion: 3 },
      report: { from: 2, to: 3, description: 'schema version 3: optional asDrawing on a picture attachment; no record changed', changedRecordIds: [], notes: [] },
    };
  },
};
