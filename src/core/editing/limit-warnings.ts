/**
 * The checker's warning about a limit (steps 9.3 step 3 and 4c), shared by the content importer and the reaction editor: a condition that is the
 * card's own condition (a condition variant label, a stage label, or a stage or variant qualifier or text) says nothing about the compound.
 * Pure and total: it reads a saved record or a half-written draft. Listed, never refused.
 */
import { richTextPlain } from '../text';

export const REPEATED_CONDITION_WARNING = "this limit's condition repeats the card's own condition, so it says nothing about the compound: state what is true of the compound, or drop the condition";

type Bag = Record<string, unknown>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
const bags = (value: unknown): Bag[] => (Array.isArray(value) ? value.filter(isBag) : []);
const plain = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function repeatsOwnCondition(reaction: unknown, condition: string | undefined): boolean {
  if (condition === undefined || !isBag(reaction)) return false;
  const text = plain(richTextPlain(condition, () => undefined));
  if (text === '') return false;
  const stages = bags(reaction.stages);
  const variants = bags(reaction.conditionVariants);
  const own: unknown[] = [...stages, ...variants].map((one) => one.label);
  for (const { parameters } of [...stages, ...variants]) {
    if (!isBag(parameters)) continue;
    if (Array.isArray(parameters.other)) own.push(...(parameters.other as unknown[]));
    own.push(parameters.text);
  }
  return own.some((one) => typeof one === 'string' && plain(one) === text);
}
