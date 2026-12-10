import { buildIcsCalendar } from './ics';
import { broadcasterLabel, SERIES_LABELS, SESSION_TYPE_LABELS, type Language } from './i18n';
import type { SeriesId, Session } from './types';

export const SITE_URL = 'https://sebastiankrell.github.io/motorsport-calendar/';
// Pfad der abonnierbaren Feeds relativ zur Basis-URL (s. vite.config.ts).
export const ICS_FEED_DIR = 'data/ics';
export const ALL_SERIES_FEED = 'alle';
const FEED_LANGUAGE: Language = 'de';
const FEED_REFRESH_HOURS = 12;

export function feedFileName(series: SeriesId | typeof ALL_SERIES_FEED): string {
  return `${series}.ics`;
}

export function sessionSummary(session: Session, language: Language): string {
  return `${SERIES_LABELS[language][session.series]} – ${session.eventName} (${SESSION_TYPE_LABELS[language][session.sessionType]})`;
}

// Beschreibungstext eines Kalendertermins: die eigentliche Frage "wo kann
// ich das schauen?" soll auch im Kalender beantwortet sein, nicht nur in der App.
export function describeSession(session: Session, language: Language): string {
  const de = language === 'de';
  const lines: string[] = [];
  if (session.confidence === 'date-only') {
    lines.push(de ? 'Uhrzeit noch nicht bekannt.' : 'Start time not yet known.');
  }
  if (session.broadcasters.length > 0) {
    lines.push(de ? 'Übertragung in Deutschland:' : 'Broadcast in Germany:');
    for (const broadcaster of session.broadcasters) {
      const label = broadcasterLabel(broadcaster.name, language);
      lines.push(broadcaster.url ? `• ${label}: ${broadcaster.url}` : `• ${label}`);
    }
  }
  lines.push('', de ? `Alle Termine: ${SITE_URL}` : `All events: ${SITE_URL}`);
  return lines.join('\n');
}

// Ein Feed pro Serie plus ein Gesamtfeed. Erzeugt beim Build aus
// sessions.json (s. vite.config.ts), nicht vom Collector -- so muss der
// tägliche Cron keine zusätzlichen generierten Dateien committen.
export function buildIcsFeeds(sessions: Session[]): Map<string, string> {
  const language = FEED_LANGUAGE;
  const options = (name: string) => ({
    name,
    refreshHours: FEED_REFRESH_HOURS,
    describe: (session: Session) => describeSession(session, language),
  });
  const summary = (session: Session) => sessionSummary(session, language);

  const feeds = new Map<string, string>();
  feeds.set(feedFileName(ALL_SERIES_FEED), buildIcsCalendar(sessions, summary, options('Motorsport-Kalender')));

  const bySeries = new Map<SeriesId, Session[]>();
  for (const session of sessions) {
    bySeries.set(session.series, [...(bySeries.get(session.series) ?? []), session]);
  }
  for (const [series, seriesSessions] of bySeries) {
    feeds.set(
      feedFileName(series),
      buildIcsCalendar(seriesSessions, summary, options(`${SERIES_LABELS[language][series]} · Motorsport-Kalender`)),
    );
  }
  return feeds;
}
