/**
 * The breadcrumb's page lookup must not pull the address module into the initial download (step 9.3c, 1): the frame is in the first chunk,
 * `address-state` is behind the lazy address driver. Read from the source, so the rule fails before a build would show the bytes.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('the frame stays clear of the lazy address module', () => {
  it('use-frame.ts does not import address-state', () => {
    expect(readFileSync('src/app/window/use-frame.ts', 'utf8')).not.toMatch(/from '\.\/address-state'/);
  });
});
