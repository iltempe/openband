import { describe, expect, it } from 'vitest';
import { isMonitored, monitoredTracks } from './inputMonitor';

const base = { monitor: false, monitorTracks: {} as Record<string, boolean>, armed: {} as Record<string, number>, trackDevice: {} as Record<string, string>, deviceId: null as string | null };

describe('input monitoring (issue #58)', () => {
  it('hears a track whose monitor is on, armed or not, from its own device and channel', () => {
    const s = { ...base, monitorTracks: { a: true }, armed: { b: 1 }, trackDevice: { a: 'usb' } };
    expect(monitoredTracks(s, ['a', 'b'])).toEqual([{ trackId: 'a', deviceId: 'usb', channel: 0 }]);
  });
  it('"monitor armed tracks" hears every armed track on its input channel', () => {
    const s = { ...base, monitor: true, armed: { b: 2 }, deviceId: 'iface' };
    expect(monitoredTracks(s, ['a', 'b'])).toEqual([{ trackId: 'b', deviceId: 'iface', channel: 2 }]);
  });
  it('a track turned off by hand stays off even when armed with monitoring on', () => {
    const s = { ...base, monitor: true, armed: { b: 0 }, monitorTracks: { b: false } };
    expect(monitoredTracks(s, ['b'])).toEqual([]);
    expect(isMonitored(s, 'b')).toBe(false);
  });
  it('while recording, the recorded tracks are heard when monitoring is on', () => {
    expect(monitoredTracks({ ...base, monitor: true }, ['a'], ['a'])).toHaveLength(1);
    expect(monitoredTracks(base, ['a'], ['a'])).toHaveLength(0);
  });
});
