/**
 * A rich text as plain words (step 9.2 A1): bold, italic, sub, sup and links keep their words, a paragraph ends with a space, bullets
 * become one line of items joined by "; ". Pure and total (parsing never throws), so a card can show a limitations line without markup.
 */
import type { RichNode } from './contracts';
import { parseRichText } from './richtext';

function flat(nodes: readonly RichNode[]): string {
  return nodes
    .map((node): string => {
      switch (node.type) {
        case 'text':
        case 'sub':
        case 'sup':
          return node.text;
        case 'link':
          return node.label;
        case 'strong':
        case 'em':
        case 'paragraph':
          return flat(node.children);
        case 'bullets':
          return node.items.map((item) => flat(item).trim()).join('; ');
      }
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function richTextPlain(source: string): string {
  return flat(parseRichText(source));
}
