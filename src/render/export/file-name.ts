/** The name of an exported picture file (step 8.6 A2): "<name> - ORN.svg|png", without the characters a file system refuses. */
export type PictureFormat = 'svg' | 'png';

const MAX_NAME = 120;
// eslint-disable-next-line no-control-regex -- control characters are exactly what a file name may not hold
const UNSAFE = /[\\/:*?"<>|\u0000-\u001f\u007f]/g;

export function pictureFileName(name: string, format: PictureFormat): string {
  const safe = name.replace(UNSAFE, '-').replace(/^[\s.]+/, '').slice(0, MAX_NAME).replace(/[\s.]+$/, '');
  return `${safe === '' ? 'Picture' : safe} - ORN.${format}`;
}
