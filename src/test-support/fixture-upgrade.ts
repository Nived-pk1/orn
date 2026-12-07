/**
 * The frozen schema fixtures stay at the version they were written for (docs/MIGRATION.md §1). The invalid fixtures of version 1 are
 * checked against the CURRENT schema, so a test brings a version 1 or 2 document to the current version with the real migration chain first
 * (every step so far changes nothing but the number); any other version is left alone, so a "newer version" fixture stays newer.
 */
import type { MigratableDocument } from '@/core/migrations/contracts';
import { migrationRunner } from '@/core/migrations/runner';

export function upgradeFrozenFixture(raw: unknown): unknown {
  if (typeof raw === 'object' && raw !== null && [1, 2].includes((raw as { schemaVersion?: number }).schemaVersion ?? 0)) {
    const out = migrationRunner.run(raw as MigratableDocument);
    return out.ok ? out.doc : raw;
  }
  return raw;
}
