import type { SchemaMigration } from '../contracts';
import { migrateV1ToV2 } from './v1-to-v2';
import { migrateV2ToV3 } from './v2-to-v3';
import { migrateV3ToV4 } from './v3-to-v4';

/**
 * Registered schema migrations, one per version step (docs/MIGRATION.md §1–§3, CLAUDE.md §7). The chain runs from the document's
 * version up to CURRENT_SCHEMA_VERSION. 1 to 2: step 5.5c (optional arrangement fields on navigator_anchor).
 * 2 to 3: step 8.5h (optional asDrawing on a picture attachment). 3 to 4: step 9.3 (limits, carbon change, no_reaction_fact).
 */
export const MIGRATIONS: readonly SchemaMigration[] = [migrateV1ToV2, migrateV2ToV3, migrateV3ToV4];
