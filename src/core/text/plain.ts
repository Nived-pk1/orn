/**
 * A rich text as plain words (step 9.2 A1): bold, italic, sub and sup keep their words, a link says the NAME of its record when the caller can
 * give it (never the record's ID: "rxn_x" is not words for a student), a paragraph ends with a space, bullets become one line of items joined by
 * "; ". Pure and total (parsing never throws), so a card can show a limitations line without markup.
 */
import type { RecordRef } from '../schema';
import type { RichNode } from './contracts';
import { parseRichText } from './richtext';

export type NameOfRef = (ref: RecordRef) => string | undefined;

function flat(nodes: readonly RichNode[], nameOf: NameOfRef | undefined): string {
  return nodes
    .map((node): string => {
      switch (node.type) {
        case 'text':
        case 'sub':
        case 'sup':
          return node.text;
        case 'link':
          return nameOf?.(node.target) ?? node.label;
        case 'strong':
        case 'em':
          return flat(node.children, nameOf);
        case 'paragraph':
          return `${flat(node.children, nameOf)} `;
        case 'bullets':
          return `${node.items.map((item) => flat(item, nameOf).trim()).join('; ')} `;
      }
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function richTextPlain(source: string, nameOf?: NameOfRef): string {
  return flat(parseRichText(source), nameOf);
}
