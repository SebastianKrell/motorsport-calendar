import { DateTime } from 'luxon';
import { expect, it } from 'vitest';
import type { Session } from '../types';
import { buildProgramme, timeline } from './schedule';

const race: Session = {
  series: 'creventic_24h', eventName: 'Michelin 24H KYALAMI', circuit: 'Kyalami', round: null,
  sessionType: 'race', startUtc: '2027-01-09T11:00:00Z', endUtc: '2027-01-10T11:00:00Z',
  source: 'scrape', confidence: 'exact', broadcasters: [], broadcastersVerifiedAt: null,
};
const practice: Session = { ...race, sessionType: 'fp', startUtc: '2027-01-08T08:30:00Z', endUtc: null };

it('leads a quiet edition with the race, not practice, and lists the finish on Sunday', () => {
  const result = buildProgramme([race, practice], DateTime.fromISO('2026-12-27T12:00:00Z'));
  expect(result.entries).toEqual([]);
  expect(result.feature).toBe(race);
  const days = timeline(result.lineup);
  expect(days.map(([r]) => [r.at.toISODate(), r.at.toFormat('HH:mm'), r.finish])).toEqual([
    ['2027-01-08', '09:30', false], ['2027-01-09', '12:00', false], ['2027-01-10', '12:00', true],
  ]);
});

it('keeps a race that spans into the current weekend in this edition', () => {
  const overnight = { ...race, startUtc: '2027-01-07T21:00:00Z', endUtc: '2027-01-08T21:00:00Z' };
  const result = buildProgramme([overnight, race], DateTime.fromISO('2027-01-08T15:00:00Z'));
  expect(result.feature).toBe(overnight);
  expect(result.entries).toEqual([overnight, race]);
});

it('retains races without an announced start time for their full calendar day', () => {
  const undated: Session = { ...race, startUtc: '2027-01-09T00:00:00Z', confidence: 'date-only', endUtc: null };
  const result = buildProgramme([undated, { ...race, startUtc: '2027-01-10T11:00:00Z', endUtc: null }],
    DateTime.fromISO('2027-01-09T15:00:00Z'));
  expect(result.feature).toBe(undated);
});
