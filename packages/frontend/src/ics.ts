import { DateTime } from 'luxon';
import type { Session, SessionType } from './types';

// Fallback-Dauer, falls kein endUtc vorliegt (z.B. ICS-Quellen ohne Endzeit) --
// grobe, aber plausible Richtwerte pro Sessiontyp.
const DEFAULT_DURATION_MINUTES: Record<SessionType, number> = {
  fp: 90,
  sprint_quali: 45,
  quali: 60,
  sprint: 60,
  race: 180,
  event: 480,
};

export interface IcsCalendarOptions {
  /** Kalendername, den Kalender-Apps beim Abonnieren anzeigen (X-WR-CALNAME). */
  name?: string;
  /** Freitext pro Termin, z.B. wo das Rennen übertragen wird. */
  describe?: (session: Session) => string | null;
  /** Empfohlenes Aktualisierungsintervall für abonnierte Kalender. */
  refreshHours?: number;
  /** Erinnerung X Minuten vor Start (nur für ALARM_SESSION_TYPES mit Uhrzeit). */
  alarmMinutesBefore?: number;
}

// Erinnerungen nur dort, wo man wirklich einschalten will -- nicht für jedes
// Training. Termine ohne Uhrzeit bekommen keine: ein Alarm relativ zu einem
// Ganztagstermin würde um Mitternacht auslösen.
const ALARM_SESSION_TYPES: SessionType[] = ['sprint_quali', 'quali', 'sprint', 'race'];

function buildAlarm(session: Session, summary: string, minutesBefore: number | undefined): string[] {
  if (!minutesBefore || session.confidence === 'date-only') return [];
  if (!ALARM_SESSION_TYPES.includes(session.sessionType)) return [];
  return [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `TRIGGER:-PT${minutesBefore}M`,
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
  ];
}

function formatIcsDateTime(iso: string): string {
  return DateTime.fromISO(iso, { zone: 'utc' }).toFormat("yyyyMMdd'T'HHmmss'Z'");
}

function formatIcsDate(iso: string): string {
  return DateTime.fromISO(iso, { zone: 'utc' }).toFormat('yyyyMMdd');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
    .replace(/\r?\n/g, '\\n');
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// RFC 5545: Zeilen länger als 75 Oktette werden umbrochen, Folgezeilen
// beginnen mit einem Leerzeichen. Gezählt wird in UTF-8-Bytes (Umlaute,
// Gedankenstriche), ohne ein Zeichen mittendrin zu trennen.
const encoder = new TextEncoder();
export function foldLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // Folgezeilen: 1 Byte fürs Leerzeichen
    if (currentBytes + charBytes > limit) {
      parts.push(current);
      current = '';
      currentBytes = 0;
    }
    current += char;
    currentBytes += charBytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

// Stabile UID über Zeitänderungen hinweg: Ändert sich die Startzeit (oder
// wird aus "Datum ohne Uhrzeit" eine echte Uhrzeit), muss ein abonnierter
// Kalender den Termin aktualisieren statt einen zweiten anzulegen. Deshalb
// steckt die Startzeit nicht in der UID, sondern nur Serie, Event, Saison,
// Sessiontyp und die laufende Nummer innerhalb des Events (FP1, FP2, ...).
function buildUids(sessions: Session[]): Map<Session, string> {
  const sorted = [...sessions].sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  const counters = new Map<string, number>();
  const uids = new Map<Session, string>();
  for (const session of sorted) {
    const year = session.startUtc.slice(0, 4);
    const key = `${slugify(session.series)}-${slugify(session.eventName)}-${year}-${slugify(session.sessionType)}`;
    const index = counters.get(key) ?? 0;
    counters.set(key, index + 1);
    uids.set(session, `${key}-${index + 1}@motorsport-calendar`);
  }
  return uids;
}

function buildVEvent(
  session: Session,
  uid: string,
  summary: string,
  description: string | null,
  alarmMinutesBefore?: number,
): string[] {
  // Ohne bekannte Uhrzeit als Ganztagstermin exportieren, nicht als 00:00 UTC
  // -- sonst zeigt der Kalender eine erfundene Uhrzeit (CLAUDE.md:
  // "eine falsche Zeit ist schlimmer als keine").
  const timing =
    session.confidence === 'date-only'
      ? [
          `DTSTART;VALUE=DATE:${formatIcsDate(session.startUtc)}`,
          `DTEND;VALUE=DATE:${formatIcsDate(
            DateTime.fromISO(session.endUtc ?? session.startUtc, { zone: 'utc' }).plus({ days: 1 }).toISO()!,
          )}`,
        ]
      : [
          `DTSTART:${formatIcsDateTime(session.startUtc)}`,
          `DTEND:${formatIcsDateTime(
            session.endUtc ??
              DateTime.fromISO(session.startUtc, { zone: 'utc' })
                .plus({ minutes: DEFAULT_DURATION_MINUTES[session.sessionType] })
                .toISO()!,
          )}`,
        ];

  return [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatIcsDateTime(DateTime.utc().toISO()!)}`,
    ...timing,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(session.circuit)}`,
    ...(description ? [`DESCRIPTION:${escapeIcsText(description)}`] : []),
    ...buildAlarm(session, summary, alarmMinutesBefore),
    'END:VEVENT',
  ];
}

// Baut eine vollständige .ics-Datei aus einer oder mehreren Sessions -- für
// den Download eines Rennwochenendes ebenso wie für die abonnierbaren Feeds
// pro Serie (s. icsFeeds.ts).
export function buildIcsCalendar(
  sessions: Session[],
  summaryFor: (session: Session) => string,
  options: IcsCalendarOptions = {},
): string {
  const uids = buildUids(sessions);
  const header = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//motorsport-calendar//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...(options.name ? [`X-WR-CALNAME:${escapeIcsText(options.name)}`] : []),
    ...(options.refreshHours
      ? [
          `REFRESH-INTERVAL;VALUE=DURATION:PT${options.refreshHours}H`,
          `X-PUBLISHED-TTL:PT${options.refreshHours}H`,
        ]
      : []),
  ];
  const lines = [
    ...header,
    ...sessions.flatMap((session) =>
      buildVEvent(
        session,
        uids.get(session)!,
        summaryFor(session),
        options.describe?.(session) ?? null,
        options.alarmMinutesBefore,
      ),
    ),
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

// Löst den Download der generierten .ics-Datei im Browser aus.
export function triggerIcsDownload(filename: string, icsContent: string): void {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
