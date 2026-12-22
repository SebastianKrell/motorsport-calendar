import { describe, expect, it } from 'vitest';
import type { Session } from './types';
import { formatTrackTime, formatWhen } from './formatSessionTime';

const session: Session = {
  series: 'wec',
  eventName: 'Test',
  circuit: 'Test',
  round: 1,
  sessionType: 'race',
  startUtc: '2026-07-04T22:30:00Z',
  endUtc: null,
  source: 'scrape',
  confidence: 'exact',
  broadcasters: [],
  broadcastersVerifiedAt: null,
};

describe('formatWhen', () => {
  it('converts exact session times and dates to the selected time zone', () => {
    expect(formatWhen(session, 'Europe/Berlin', 'de')).toBe('So 05.07. · 00:30');
    expect(formatWhen(session, 'America/New_York', 'en')).toBe('Sat 04 Jul · 18:30');
  });

  it('does not shift a date-only event into a different calendar day', () => {
    expect(
      formatWhen({ ...session, startUtc: '2026-07-04T00:00:00Z', confidence: 'date-only' }, 'America/Los_Angeles', 'en'),
    ).toBe('Sat 04 Jul · Time to be confirmed');
  });
});

describe('formatWhen for races past midnight', () => {
  it('shows the finish when a session ends on a later day', () => {
    expect(
      formatWhen({ ...session, startUtc: '2027-06-12T14:00:00Z', endUtc: '2027-06-13T14:00:00Z' }, 'Europe/Berlin', 'de'),
    ).toBe('Sa 12.06. · 16:00 → So 13.06. · 16:00');
  });

  it('keeps same-day sessions short', () => {
    expect(formatWhen({ ...session, endUtc: '2026-07-04T23:30:00Z' }, 'Europe/Berlin', 'de')).toBe('So 05.07. · 00:30');
  });
});

describe('formatTrackTime', () => {
  it('shows the circuit time when it differs from the selected zone', () => {
    expect(
      formatTrackTime({ ...session, circuit: 'Daytona International Speedway', startUtc: '2027-01-23T18:40:00Z' }, 'Europe/Berlin', 'de'),
    ).toBe('Ortszeit 13:40');
  });

  it('includes the weekday when the local date differs', () => {
    expect(
      formatTrackTime({ ...session, circuit: 'Mount Panorama Bathurst', startUtc: '2027-02-13T19:45:00Z' }, 'Europe/Berlin', 'en'),
    ).toBe('Local Sun 06:45');
  });

  it('returns null for unknown circuits, same offsets and date-only sessions', () => {
    expect(formatTrackTime({ ...session, circuit: 'Unknown Ring' }, 'Europe/Berlin', 'de')).toBeNull();
    expect(formatTrackTime({ ...session, circuit: 'Nürburgring' }, 'Europe/Berlin', 'de')).toBeNull();
    expect(formatTrackTime({ ...session, circuit: 'Daytona', confidence: 'date-only' }, 'Europe/Berlin', 'de')).toBeNull();
  });
});
