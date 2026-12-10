import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { hasFreeBroadcaster, isBroadcasterInfoUncertain } from './broadcasterInfo';
import type { Session } from './types';

const base: Session = {
  series: 'gt_open',
  eventName: 'Spa',
  circuit: 'Spa-Francorchamps',
  round: 1,
  sessionType: 'race',
  startUtc: '2027-05-01T12:00:00.000Z',
  endUtc: null,
  source: 'scrape',
  confidence: 'exact',
  broadcasters: [{ name: 'YouTube', type: 'free-stream' }],
  broadcastersVerifiedAt: '2026-12-01',
};
const now = DateTime.fromISO('2026-12-10T00:00:00Z');

describe('isBroadcasterInfoUncertain', () => {
  it('is certain for a recent, not flagged entry', () => {
    expect(isBroadcasterInfoUncertain(base, now)).toBe(false);
  });
  it('is uncertain when flagged unverified, even if recent', () => {
    expect(isBroadcasterInfoUncertain({ ...base, broadcastersUnverified: true }, now)).toBe(true);
  });
  it('is uncertain after 60 days', () => {
    expect(isBroadcasterInfoUncertain({ ...base, broadcastersVerifiedAt: '2026-08-01' }, now)).toBe(true);
  });
});

describe('hasFreeBroadcaster', () => {
  it('accepts free TV and free streams only', () => {
    expect(hasFreeBroadcaster(base)).toBe(true);
    expect(hasFreeBroadcaster({ ...base, broadcasters: [{ name: 'Sky', type: 'pay-tv' }] })).toBe(false);
    expect(hasFreeBroadcaster({ ...base, broadcasters: [] })).toBe(false);
  });
});
