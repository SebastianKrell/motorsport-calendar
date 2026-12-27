import { DateTime } from 'luxon';
import { displayStart } from '../formatSessionTime';
import { SERIES_LABELS } from '../i18n';
import { DEFAULT_DURATION_MINUTES } from '../sessionDuration';
import { DEFAULT_TIME_ZONE } from '../timeZones';
import type { Session } from '../types';

export const isRace = (s: Session) => s.sessionType === 'race' || s.sessionType === 'sprint';
export const localStart = (s: Session) => displayStart(s, DEFAULT_TIME_ZONE).setLocale('de');
export const programmeZone = (at: DateTime) => at.setZone(DEFAULT_TIME_ZONE).isInDST ? 'MESZ' : 'MEZ';

export function timetableZoneNote(firstDay: DateTime, lastDay = firstDay) {
  // Date-only entries carry UTC placeholders; keep their displayed calendar dates.
  const start = firstDay.setZone(DEFAULT_TIME_ZONE, { keepLocalTime: true }).startOf('day');
  const end = lastDay.setZone(DEFAULT_TIME_ZONE, { keepLocalTime: true }).endOf('day');
  return `Alle Zeiten in ${start.offset === end.offset ? programmeZone(start) : 'MEZ/MESZ'}.`;
}

export const eventTitle = (s: Session) => s.eventName.replace(/\bKYALAMI\b/g, 'Kyalami');
export const seriesName = (s: Session) => SERIES_LABELS.de[s.series];
const startDay = (s: Session) => localStart(s).toISODate()!;
const endDay = (s: Session) => s.endUtc && s.confidence === 'exact'
  ? DateTime.fromISO(s.endUtc).setZone(DEFAULT_TIME_ZONE).toISODate()!
  : startDay(s);

export function editionFromUrl(search: URLSearchParams) {
  const value = search.get('weekend');
  if (value === null) return null;
  const date = DateTime.fromISO(value, { zone: DEFAULT_TIME_ZONE });
  if (date.toISODate() !== value) throw new Error('Ungültiges Wochenenddatum. Bitte JJJJ-MM-TT verwenden.');
  return date;
}

export function weekDays(entries: Session[], monday: DateTime) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = monday.plus({ days: i });
    const starts = entries.filter((s) => startDay(s) === date.toISODate());
    return { date, races: starts.filter(isRace), other: starts.filter((s) => !isRace(s)) };
  }).filter((d) => d.date.weekday >= 5 || d.races.length || d.other.length);
}

export function startGroups(sessions: Session[]) {
  const timed = sessions.filter((s) => s.confidence === 'exact')
    .sort((a, b) => localStart(a).toMillis() - localStart(b).toMillis());
  const untimed = sessions.filter((s) => s.confidence === 'date-only')
    .sort((a, b) => seriesName(a).localeCompare(seriesName(b), 'de') || eventTitle(a).localeCompare(eventTitle(b), 'de'));
  return { timed, untimed };
}

function raceCutoff(s: Session): number {
  if (s.confidence === 'date-only') {
    const lastDate = (s.endUtc ?? s.startUtc).slice(0, 10);
    return DateTime.fromISO(lastDate, { zone: DEFAULT_TIME_ZONE }).plus({ days: 1 }).toMillis();
  }
  return s.endUtc ? DateTime.fromISO(s.endUtc).toMillis()
    : localStart(s).plus({ minutes: DEFAULT_DURATION_MINUTES[s.sessionType] }).toMillis();
}

export function buildProgramme(sessions: Session[], now: DateTime, pinned: DateTime | null = null) {
  const dated = sessions.map((session) => ({ session, day: startDay(session) }))
    .sort((a, b) => a.day.localeCompare(b.day) || a.session.startUtc.localeCompare(b.session.startUtc));
  // A race belongs to its start week, even when it is still running on Monday.
  const next = pinned ? undefined : dated.find(({ session }) => isRace(session) && raceCutoff(session) > now.toMillis());
  const anchor = pinned ?? (next && DateTime.fromISO(next.day, { zone: DEFAULT_TIME_ZONE }));
  const monday = (anchor ?? now).setZone(DEFAULT_TIME_ZONE).setLocale('de').startOf('week');
  const sunday = monday.plus({ days: 6 });
  const first = monday.toISODate()!;
  const last = sunday.toISODate()!;
  const entries = anchor ? dated.filter(({ day }) => day >= first && day <= last).map(({ session }) => session) : [];
  const feature = next?.session ?? entries.find(isRace);
  return { monday, sunday, entries, feature, nextUpdate: next ? raceCutoff(next.session) : null };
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
