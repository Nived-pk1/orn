/** Step 8.6 A2: the file is "<name> - ORN.svg/.png"; characters unsafe in file names are replaced. */
import { describe, expect, it } from 'vitest';
import { pictureFileName } from './file-name';

describe('the file name of a picture', () => {
  it('is "<name> - ORN.<format>", letters of any script and arrows kept', () => {
    expect(pictureFileName('1° alcohol → aldehyde (PCC)', 'svg')).toBe('1° alcohol → aldehyde (PCC) - ORN.svg');
    expect(pictureFileName('α-Halogenation', 'png')).toBe('α-Halogenation - ORN.png');
  });
  it('replaces every character a file system refuses, and control characters', () => {
    expect(pictureFileName('a/b\\c:d*e?f"g<h>i|j\u0007k\nl', 'svg')).toBe('a-b-c-d-e-f-g-h-i-j-k-l - ORN.svg');
  });
  it('has no leading dot, no outer spaces; an empty name is "Picture"; a long name is cut', () => {
    expect(pictureFileName('  ..hidden. ', 'svg')).toBe('hidden - ORN.svg');
    expect(pictureFileName(' ', 'png')).toBe('Picture - ORN.png');
    expect(pictureFileName('x'.repeat(500), 'svg')).toBe(`${'x'.repeat(120)} - ORN.svg`);
  });
});
