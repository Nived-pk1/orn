/** Step 9.9: the Status page's words, and the same object until the status or the log changes. */
import { describe, expect, it } from 'vitest';
import type { WindowServices } from './context';
import { statusPortsOf } from './status-ports';

const status = (over: object) => ({ layoutNotice: null, notices: null, search: { state: 'idle', reason: '' }, ...over });

describe('status ports', () => {
  it('says each state and the log entries in words, hostile text as it is', () => {
    let held = status({ layoutNotice: 'fallback layout (timeout) of "map"', notices: { crashSuspected: true }, search: { state: 'down', reason: 'worker gone' } });
    const entries = [{ seq: 1, atMs: 0, source: 'app', event: { type: 'layout_notice', message: '<script>x</script>' } }, { seq: 2, atMs: 0, source: 'worker', event: { type: 'restart', reason: 'timeout' } }];
    const ports = statusPortsOf({ status: { get: () => held, subscribe: () => () => undefined }, log: { get: () => entries, dropped: () => 3, subscribe: () => () => undefined } } as unknown as WindowServices);
    const report = ports.get();
    expect(report.layout).toContain('timeout');
    expect(report.search).toBe('Search is not working: worker gone.');
    expect(report.crash).toBe('The last session did not close cleanly.');
    expect(report.dropped).toBe(3);
    expect(report.log.map((l) => l.words)).toEqual(['layout_notice: <script>x</script>', 'restart: timeout']);
    expect(report.log[0]?.when).toBe('1970-01-01 00:00:00');
    expect(ports.get()).toBe(report);
    held = status({});
    expect(ports.get()).toMatchObject({ layout: 'No layout has fallen back in this session.', crash: 'Whether the last session closed cleanly is not known here.' });
  });
});
