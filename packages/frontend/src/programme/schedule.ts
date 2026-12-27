import { DateTime } from 'luxon';
import { displayStart } from '../formatSessionTime';
import { SERIES_LABELS } from '../i18n';
import { DEFAULT_TIME_ZONE } from '../timeZones';
import type { Session } from '../types';

export const isRace = (s: Session) => s.sessionType === 'race' || s.sessionType === 'sprint';
export const localStart = (s: Session) => displayStart(s, DEFAULT_TIME_ZONE).setLocale('de');
export const eventTitle = (s: Session) => s.eventName.replace(/\bKYALAMI\b/g, 'Kyalami');
export const seriesName = (s: Session) => SERIES_LABELS.de[s.series];
const startDay = (s: Session) => localStart(s).toISODate()!;
const endDay = (s: Session) => s.endUtc && s.confidence === 'exact'
  ? DateTime.fromISO(s.endUtc).setZone(DEFAULT_TIME_ZONE).toISODate()!
  : startDay(s);

function weekendOf(date: DateTime) {
  const friday = date.startOf('week').plus({ days: 4 });
  return { friday, sunday: friday.plus({ days: 2 }) };
}

export function editionFromUrl(search: URLSearchParams, generatedAt: string) {
  const value = search.get('weekend');
  if (value === null) return DateTime.fromISO(generatedAt);
  const date = DateTime.fromISO(value, { zone: DEFAULT_TIME_ZONE });
  if (date.toISODate() !== value) throw new Error('Ungültiges Wochenenddatum. Bitte JJJJ-MM-TT verwenden.');
  return date;
}

export function weekendDays(entries: Session[], friday: DateTime) {
  return Array.from({ length: 3 }, (_, i) => {
    const date = friday.plus({ days: i });
    const starts = entries.filter((s) => startDay(s) === date.toISODate());
    return { date, races: starts.filter(isRace), other: starts.filter((s) => !isRace(s)) };
  });
}

export function startGroups(sessions: Session[]) {
  const timed = sessions.filter((s) => s.confidence === 'exact')
    .sort((a, b) => localStart(a).toMillis() - localStart(b).toMillis());
  const untimed = sessions.filter((s) => s.confidence === 'date-only')
    .sort((a, b) => seriesName(a).localeCompare(seriesName(b), 'de') || eventTitle(a).localeCompare(eventTitle(b), 'de'));
  return { timed, untimed };
}

export function buildProgramme(sessions: Session[], date: DateTime) {
  const edition = date.setZone(DEFAULT_TIME_ZONE).setLocale('de');
  const weekend = weekendOf(edition);
  const sorted = [...sessions].sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  const overlaps = (s: Session, range: typeof weekend) =>
    startDay(s) <= range.sunday.toISODate()! && endDay(s) >= range.friday.toISODate()!;
  const entries = sorted.filter((s) => overlaps(s, weekend));
  const eligible = (s: Session) => s.confidence === 'date-only'
    ? startDay(s) >= edition.toISODate()!
    : DateTime.fromISO(s.endUtc ?? s.startUtc) >= edition;
  const upcoming = sorted.filter(eligible);
  const feature = entries.find((s) => isRace(s) && eligible(s))
    ?? entries.find(isRace) ?? upcoming.find(isRace) ?? upcoming[0];
  // When the edition is quiet, show the programme around the next race instead.
  const focusDate = feature ? localStart(feature) : edition;
  const focus = entries.length ? weekend : weekendOf(focusDate);
  const lineup = entries.length ? entries : sorted.filter((s) =>
    overlaps(s, focus) || (feature && startDay(s) === startDay(feature)));
  const nextRaces = upcoming.filter((s) => isRace(s) && startDay(s) > focus.sunday.toISODate()!);
  const seen = new Set<string>();
  const nextEvents = nextRaces.filter((s) => {
    const key = `${s.series}:${s.eventName}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 3);
  return { edition, weekend, entries, feature, lineup, nextEvents };
}

export function timeline(sessions: Session[]) {
  const rows = sessions.flatMap((session) => {
    const rows = [{ session, at: localStart(session), finish: false }];
    if (isRace(session) && session.endUtc && endDay(session) !== startDay(session)) {
      rows.push({ session, at: DateTime.fromISO(session.endUtc).setZone(DEFAULT_TIME_ZONE).setLocale('de'), finish: true });
    }
    return rows;
  }).sort((a, b) => a.at.toMillis() - b.at.toMillis());
  const days = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.at.toISODate()!;
    const day = days.get(key) ?? [];
    day.push(row);
    days.set(key, day);
  }
  return [...days.values()];
}
