import { describe, expect, it } from 'vitest';
import { buildIcsCalendar, foldLine } from './ics';
import type { Session } from './types';

const makeSession = (overrides: Partial<Session>): Session => ({
  series: 'f1',
  eventName: 'Test Grand Prix',
  circuit: 'Test Circuit',
  round: 1,
  sessionType: 'race',
  startUtc: '2026-09-13T13:00:00.000Z',
  endUtc: null,
  source: 'api',
  confidence: 'exact',
  broadcasters: [],
  broadcastersVerifiedAt: null,
  ...overrides,
});

describe('buildIcsCalendar', () => {
  it('produces a valid VCALENDAR wrapper with one VEVENT per session', () => {
    const ics = buildIcsCalendar(
      [makeSession({ sessionType: 'fp' }), makeSession({ sessionType: 'race' })],
      (s) => `F1 – Test Grand Prix (${s.sessionType})`,
    );

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('SUMMARY:F1 – Test Grand Prix (race)');
    expect(ics).toContain('LOCATION:Test Circuit');
  });

  it('uses the known endUtc when present', () => {
    const ics = buildIcsCalendar(
      [makeSession({ startUtc: '2026-09-13T13:00:00.000Z', endUtc: '2026-09-13T15:00:00.000Z' })],
      () => 'Race',
    );
    expect(ics).toContain('DTSTART:20260913T130000Z');
    expect(ics).toContain('DTEND:20260913T150000Z');
  });

  it('falls back to a default duration per session type when endUtc is missing', () => {
    const ics = buildIcsCalendar([makeSession({ sessionType: 'fp', startUtc: '2026-09-13T10:00:00.000Z', endUtc: null })], () => 'FP');
    expect(ics).toContain('DTSTART:20260913T100000Z');
    expect(ics).toContain('DTEND:20260913T113000Z');
  });

  it('escapes commas and semicolons in free text', () => {
    const ics = buildIcsCalendar(
      [makeSession({ circuit: 'Spa-Francorchamps, Belgium; Ardennes' })],
      () => 'Race',
    );
    expect(ics).toContain('LOCATION:Spa-Francorchamps\\, Belgium\\; Ardennes');
  });
});

describe('buildIcsCalendar – Ganztag, UIDs, Umbruch', () => {
  it('exports date-only sessions as all-day events instead of 00:00 UTC', () => {
    const ics = buildIcsCalendar(
      [makeSession({ confidence: 'date-only', startUtc: '2027-07-15T00:00:00.000Z', endUtc: null })],
      () => 'Goodwood',
    );
    expect(ics).toContain('DTSTART;VALUE=DATE:20270715');
    expect(ics).toContain('DTEND;VALUE=DATE:20270716');
    expect(ics).not.toContain('DTSTART:2027');
  });

  it('keeps the UID stable when the start time changes', () => {
    const uidOf = (session: Session) => buildIcsCalendar([session], () => 'Race').match(/UID:(.*)/)?.[1];
    const dateOnly = makeSession({ confidence: 'date-only', startUtc: '2027-03-27T00:00:00.000Z' });
    const exact = makeSession({ startUtc: '2027-03-27T14:00:00.000Z' });
    expect(uidOf(dateOnly)).toBe(uidOf(exact));
  });

  it('numbers multiple sessions of the same type within one event', () => {
    const ics = buildIcsCalendar(
      [
        makeSession({ sessionType: 'fp', startUtc: '2027-03-12T13:00:00.000Z' }),
        makeSession({ sessionType: 'fp', startUtc: '2027-03-12T10:00:00.000Z' }),
      ],
      () => 'FP',
    );
    const uids = [...ics.matchAll(/UID:(.*)/g)].map((m) => m[1].trim());
    expect(new Set(uids).size).toBe(2);
    expect(uids[1]).toBe('f1-test-grand-prix-2027-fp-1@motorsport-calendar');
  });

  it('adds calendar name, refresh interval and description', () => {
    const ics = buildIcsCalendar([makeSession({})], () => 'Race', {
      name: 'WEC · Motorsport-Kalender',
      refreshHours: 12,
      describe: () => 'Übertragung: Eurosport',
    });
    expect(ics).toContain('X-WR-CALNAME:WEC · Motorsport-Kalender');
    expect(ics).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT12H');
    expect(ics).toContain('DESCRIPTION:Übertragung: Eurosport');
  });

  it('folds lines longer than 75 octets', () => {
    const line = `DESCRIPTION:${'ä'.repeat(60)}`;
    const folded = foldLine(line);
    for (const part of folded.split('\r\n')) {
      expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, '')).toBe(line);
  });
});

describe('buildIcsCalendar – Erinnerungen', () => {
  it('adds a reminder to races and qualifyings with a known time', () => {
    const ics = buildIcsCalendar([makeSession({ sessionType: 'race' })], () => 'Race', { alarmMinutesBefore: 30 });
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-PT30M');
  });

  it('adds no reminder to practice sessions or date-only sessions', () => {
    const ics = buildIcsCalendar(
      [makeSession({ sessionType: 'fp' }), makeSession({ sessionType: 'race', confidence: 'date-only' })],
      () => 'X',
      { alarmMinutesBefore: 30 },
    );
    expect(ics).not.toContain('VALARM');
  });

  it('adds no reminder without the option', () => {
    expect(buildIcsCalendar([makeSession({ sessionType: 'race' })], () => 'Race')).not.toContain('VALARM');
  });
});

