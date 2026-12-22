import { DateTime } from 'luxon';
import { getCircuitTimeZone } from './circuitFlags';
import { localeFor, UI_TEXT, type Language } from './i18n';
import type { Session } from './types';

export function displayStart(session: Session, timeZone: string): DateTime {
  const start = DateTime.fromISO(session.startUtc, { zone: 'utc' });
  return session.confidence === 'date-only' ? start : start.setZone(timeZone);
}

function formatDay(dt: DateTime, language: Language): string {
  return language === 'de' ? dt.toFormat('ccc dd.LL.') : dt.toFormat('ccc dd LLL');
}

export function formatWhen(session: Session, timeZone: string, language: Language): string {
  const start = displayStart(session, timeZone).setLocale(localeFor(language));
  const day = formatDay(start, language);
  if (session.confidence === 'date-only') return `${day} · ${UI_TEXT[language].timePending}`;
  const when = `${day} · ${start.toFormat('HH:mm')}`;

  // Über Mitternacht laufende Rennen (24h) mit Ende anzeigen, sonst wirkt
  // "Sa 16:00" wie ein normales Rennen.
  const end = session.endUtc ? DateTime.fromISO(session.endUtc, { zone: 'utc' }).setZone(timeZone).setLocale(localeFor(language)) : null;
  if (!end || !end.isValid || end.hasSame(start, 'day') || end <= start) return when;
  return `${when} → ${formatDay(end, language)} · ${end.toFormat('HH:mm')}`;
}

// Startzeit in Streckenzeit ("Ortszeit 14:00"), nur wenn die Strecke bekannt
// ist und ihre Zone zu diesem Zeitpunkt vom gewählten Offset abweicht.
export function formatTrackTime(session: Session, timeZone: string, language: Language): string | null {
  if (session.confidence !== 'exact') return null;
  const zone = getCircuitTimeZone(session.circuit);
  if (!zone) return null;
  const start = DateTime.fromISO(session.startUtc, { zone: 'utc' });
  const viewer = start.setZone(timeZone);
  const local = start.setZone(zone).setLocale(localeFor(language));
  if (!local.isValid || local.offset === viewer.offset) return null;
  const time = local.hasSame(viewer, 'day') ? local.toFormat('HH:mm') : `${local.toFormat('ccc')} ${local.toFormat('HH:mm')}`;
  return `${UI_TEXT[language].trackTime} ${time}`;
}
