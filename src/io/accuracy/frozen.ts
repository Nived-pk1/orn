/**
 * Step 4b: an imported content file is frozen; later changes go only through card-changes.json or a new file. For the checker: a file of
 * which the export already holds an entry is compared entry by entry, and what differs or was added since is a WARNING (it may also be a
 * hand fix made in Studio). Card-changes files and test cases are not looked at.
 */
import type { AnyRecord, CanonicalState, Reaction } from '@/core/schema';
import { canonicalJson } from '../canonical-json';
import { collect } from './collect';
import type { ContentFile, ContentProblem } from './contracts';

type Fields = Readonly<Record<string, unknown>>;

/** The fields of a file entry that differ from what is stored; only what the file states is compared. */
function differs(entry: Fields, stored: Fields, ignore: readonly string[]): string[] {
  return Object.keys(entry)
    .filter((key) => !ignore.includes(key) && entry[key] !== undefined && canonicalJson(entry[key]) !== canonicalJson(stored[key] ?? null))
    .sort();
}

function fileWarnings(state: CanonicalState, file: ContentFile): ContentProblem[] {
  const entries = collect([file]);
  if (entries.cards.length > 0) return [];
  const found: ContentProblem[] = [];
  const absent: string[] = [];
  let held = 0;
  const compare = (id: string, entry: object, stored: object | undefined, ignore: readonly string[] = []): void => {
    if (stored === undefined) return void absent.push(id);
    held += 1;
    const names = differs(entry as Fields, stored as Fields, ignore);
    if (names.length > 0) found.push({ file: file.name, id, message: `frozen file: ${names.join(', ')} differs from the export (edited after the import, or fixed by hand in Studio)` });
  };
  for (const { value } of entries.limits) {
    const reaction = state.records.reaction[value.reactionId] as Reaction | undefined;
    for (const limit of value.applicability.limits) compare(limit.id, limit, reaction?.applicability?.limits.find((l) => l.id === limit.id));
  }
  const stored = (kind: 'class' | 'species', id: string): AnyRecord | undefined => (state.records[kind] as Record<string, AnyRecord>)[id];
  for (const { value } of entries.classes) compare(value.id, { parentIds: value.parentIds }, stored('class', value.id));
  for (const { value } of entries.species) compare(value.id, { classIds: value.classIds }, stored('species', value.id));
  const whole = ['tags', 'provenance', 'review'];
  for (const { value } of entries.reactions) compare(value.id, value, state.records.reaction[value.id], whole);
  for (const { value } of entries.facts) compare(value.id, value, state.records.no_reaction_fact[value.id], whole);
  if (held === 0) return [];
  return [...found, ...absent.map((id) => ({ file: file.name, id, message: 'frozen file: not in the export, but other entries of this file are (added after the import?)' }))];
}

export const frozenWarnings = (state: CanonicalState, files: readonly ContentFile[]): ContentProblem[] => files.flatMap((file) => fileWarnings(state, file));
