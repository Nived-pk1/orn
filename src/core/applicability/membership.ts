/**
 * Family membership for the verdicts (step 9.3, design 1d): the stated families, plus a sub-family known by its pattern when the pattern
 * matches AND every parent family holds ("Primary halides" alone would also catch halogenated acids). Derived here, never written.
 */
import type { ClassId } from '../schema';
import type { VerdictContext } from './contracts';

/** The class tree is a DAG (HIER-001); this only stops a broken one. */
const MAX_DEPTH = 8;

/** undefined: it depends on a pattern nobody has answered. */
export function holdsClass(ctx: VerdictContext, classId: string, speciesId: string, depth = 0): boolean | undefined {
  if (ctx.isMember(classId, speciesId)) return true;
  const family = ctx.state.records.class[classId as ClassId];
  const smarts = family?.generic?.smarts;
  if (family === undefined || smarts === undefined || smarts === '' || family.parentIds.length === 0 || depth >= MAX_DEPTH) return false;
  const matches = ctx.facts?.smartsMatch?.(smarts, speciesId);
  if (matches === false) return false;
  let unknown = matches === undefined;
  for (const parent of family.parentIds) {
    const held = holdsClass(ctx, parent, speciesId, depth + 1);
    if (held === false) return false;
    if (held === undefined) unknown = true;
  }
  return unknown ? undefined : true;
}
