import { DateTime } from 'luxon';
import { expect, it } from 'vitest';
import type { Session } from '../types';
import { buildProgramme, editionFromUrl, programmeZone, startGroups, timeline, timetableZoneNote, weekDays } from './schedule';

const race: Session = {
  series: 'creventic_24h', eventName: 'Michelin 24H KYALAMI', circuit: 'Kyalami', round: null,
  sessionType: 'race', startUtc: '2027-01-09T11:00:00Z', endUtc: '2027-01-10T11:00:00Z',
  source: 'scrape', confidence: 'exact', broadcasters: [], broadcastersVerifiedAt: null,
};
const practice: Session = { ...race, sessionType: 'fp', startUtc: '2027-01-08T08:30:00Z', endUtc: null };

const berlin = (date: string) => DateTime.fromISO(date, { zone: 'Europe/Berlin' });

it.each([['2027-01-09', 'MEZ'], ['2027-06-20', 'MESZ']])('labels the timetable for %s, not the current season', (date, zone) => {
  expect(timetableZoneNote(berlin(date))).toBe(`Alle Zeiten in ${zone}.`);
});

it.each([
  ['2027-03-28', 'MEZ', 'MESZ'], ['2027-10-31', 'MESZ', 'MEZ'],
])('labels race instants and the mixed timetable across the clock change on %s', (date, before, after) => {
  const utc = (clock: string) => DateTime.fromISO(`${date}T${clock}`, { zone: 'utc' });
  expect(programmeZone(utc('00:59:59'))).toBe(before);
  expect(programmeZone(utc('01:00:00'))).toBe(after);
  expect(timetableZoneNote(berlin(date))).toBe('Alle Zeiten in MEZ/MESZ.');
  expect(timetableZoneNote(berlin(date).minus({ days: 2 }), utc('23:59'))).toBe('Alle Zeiten in MEZ/MESZ.');
});

const jerez: Session = { ...race, eventName: '4 Hours of Jerez', series: 'elms', confidence: 'date-only',
  startUtc: '2027-01-16T00:00:00Z', endUtc: null };
const mexico: Session = { ...jerez, eventName: 'Mexico City ePrix', series: 'fe' };
const nextSunday: Session = { ...jerez, startUtc: '2027-01-17T00:00:00Z' };
const earlyPractice = { ...practice, startUtc: '2026-12-30T09:00:00Z' };
const sessions = [earlyPractice, practice, race, jerez, mexico, nextSunday];

it.each(['2026-12-27', '2026-12-30', '2027-01-09T12:00', '2027-01-10T11:59:59.999'])(
  'selects only the Kyalami race week at %s, skipping a practice-only week', (date) => {
  const result = buildProgramme(sessions, berlin(date));
  expect([result.monday.toISODate(), result.sunday.toISODate()]).toEqual(['2027-01-04', '2027-01-10']);
  expect(result.entries).toEqual([practice, race]);
  expect(result.feature).toBe(race);
  expect(result.nextUpdate).toBe(berlin('2027-01-10T12:00').toMillis());
  const days = timeline(result.entries);
  expect(days.map(([r]) => [r.at.toISODate(), r.at.toFormat('HH:mm'), r.finish])).toEqual([
    ['2027-01-08', '09:30', false], ['2027-01-09', '12:00', false], ['2027-01-10', '12:00', true],
  ]);
});

it.each(['2027-01-10T12:00', '2027-01-11', '2027-01-17T23:59:59.999'])(
  'includes both venues and every race in the following edition at %s', (date) => {
  const result = buildProgramme(sessions, berlin(date));
  expect(result.monday.toISODate()).toBe('2027-01-11');
  expect(result.entries).toEqual([jerez, mexico, nextSunday]);
});

it('retains the previous edition while its overnight race runs into Monday', () => {
  const overnight = { ...race, startUtc: '2027-01-10T22:00:00Z', endUtc: '2027-01-11T02:00:00Z' };
  const races = [overnight, ...sessions];
  expect(buildProgramme(races, berlin('2027-01-11T02:59')).entries).toEqual([practice, race, overnight]);
  expect(buildProgramme(races, berlin('2027-01-11T03:00')).entries).toEqual([jerez, mexico, nextSunday]);
});

it('keeps date-only events through their last listed Berlin date, ignoring placeholder hours', () => {
  const multiDay = { ...nextSunday, startUtc: '2027-01-17T23:15:00Z', endUtc: '2027-01-18T00:00:00Z' };
  expect(buildProgramme([multiDay], berlin('2027-01-18T23:59')).monday.toISODate()).toBe('2027-01-11');
  expect(buildProgramme([multiDay], berlin('2027-01-19')).entries).toEqual([]);
  expect(buildProgramme(sessions, berlin('2027-01-18')).feature).toBeUndefined();
});

it('uses the calendar duration for a missing timed finish, without publishing an estimated finish', () => {
  const sprint: Session = { ...race, sessionType: 'sprint', startUtc: '2027-01-10T22:45:00Z', endUtc: null };
  const calendar = [sprint, jerez];
  expect(buildProgramme(calendar, berlin('2027-01-11T00:44')).entries).toEqual([sprint]);
  expect(buildProgramme(calendar, berlin('2027-01-11T00:45')).entries).toEqual([jerez]);
  expect(timeline([sprint]).flat()).toHaveLength(1);
});

it('pins exactly the requested week including past and race-free editions', () => {
  const now = berlin('2027-01-18');
  expect(buildProgramme(sessions, now, berlin('2027-01-09'))).toMatchObject({ entries: [practice, race], nextUpdate: null });
  expect(buildProgramme(sessions, now, berlin('2026-12-30')).entries).toEqual([earlyPractice]);
});

it('counts local starts per day, including sprints but not finishes or varying placeholder hours', () => {
  const friday = DateTime.fromISO('2027-06-18', { zone: 'Europe/Berlin' });
  const sprint: Session = { ...race, sessionType: 'sprint', startUtc: '2027-06-19T22:10:00Z', endUtc: null };
  const untimed: Session = { ...race, confidence: 'date-only', startUtc: '2027-06-20T23:00:00Z', endUtc: null };
  const saturday = { ...race, startUtc: '2027-06-19T15:00:00Z', endUtc: '2027-06-20T15:00:00Z' };
  const other = { ...practice, startUtc: '2027-06-18T10:00:00Z' };
  const mondayPractice = { ...other, startUtc: '2027-06-14T12:00:00Z' };
  const [mon, fri, sat, sun] = weekDays([untimed, saturday, other, sprint, mondayPractice], friday.startOf('week'));
  expect(mon.other).toEqual([mondayPractice]);
  expect(fri).toMatchObject({ races: [], other: [other] });
  expect(sat.races).toEqual([saturday]);
  expect(sun.races).toEqual([untimed, sprint]);
  const later = { ...sprint, startUtc: '2027-06-20T08:00:00Z' };
  expect(startGroups([later, ...sun.races])).toEqual({ timed: [sprint, later], untimed: [untimed] });
});

it('leaves the default edition unpinned and accepts only complete calendar dates in weekend links', () => {
  expect(editionFromUrl(new URLSearchParams())).toBeNull();
  expect(editionFromUrl(new URLSearchParams('weekend=2027-06-18&day=so'))?.toISODate()).toBe('2027-06-18');
  for (const value of ['2027-06', '2027-06-31', '']) {
    expect(() => editionFromUrl(new URLSearchParams({ weekend: value }))).toThrow('Wochenenddatum');
  }
});
