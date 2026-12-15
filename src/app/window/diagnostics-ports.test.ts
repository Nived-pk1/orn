/** Step 9.8: the words for why Restore and Remove are off, in every mode that cannot write; the ports over the adapter. */
import { describe, expect, it } from 'vitest';
import { INITIAL_STATUS, type AppStatus } from '@/app/services';
import { blockedWords, quarantineRowsOf } from './diagnostics-ports';

const status = (patch: Partial<AppStatus>): AppStatus => ({ ...INITIAL_STATUS, ...patch });

describe('blockedWords', () => {
  it('a writer tab with a writable store is not blocked', () => {
    expect(blockedWords(status({ mode: 'writer' }), false)).toBeUndefined();
  });
  it.each([
    ['follower', 'other_tab_is_writer', /another tab/i],
    ['read_only', 'other_tab_is_writer', /another tab/i],
    ['read_only', 'newer_schema', /newer version/i],
    ['read_only', 'integrity_failure', /did not fit this version/i],
    ['read_only', 'migration_failed', /could not be brought up to date/i],
    ['read_only', 'something_new', /read-only/i],
    ['session_only', 'no_storage', /nothing is saved/i],
  ] as const)('%s / %s says why in words', (mode, reason, words) => {
    expect(blockedWords(status({ mode, reason }), true)).toMatch(words);
  });
  it('a store that is read-only for any other reason is still blocked, in words', () => {
    expect(blockedWords(status({ mode: 'writer' }), true)).toMatch(/read-only/i);
  });
  it('before boot has decided, nothing is allowed', () => {
    expect(blockedWords(status({ mode: null }), false)).toMatch(/still opening/i);
  });
});

describe('quarantineRowsOf', () => {
  it('is absent when nothing is saved in this session', () => {
    expect(quarantineRowsOf(undefined)).toBeUndefined();
  });
  it('lists, adds and removes through the adapter', async () => {
    const rows = [{ id: 'q1' }];
    const calls: string[] = [];
    const adapter = {
      listQuarantine: async () => rows,
      addQuarantine: async (added: unknown[]) => (calls.push(`add ${added.length}`), []),
      deleteQuarantine: async (ids: string[]) => void calls.push(`delete ${ids.join(',')}`),
    };
    const port = quarantineRowsOf(adapter as never);
    expect(await port?.list()).toEqual(rows);
    await port?.add([{ id: 'q2' } as never]);
    await port?.remove('q1');
    expect(calls).toEqual(['add 1', 'delete q1']);
  });
});
