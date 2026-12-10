import { SeasonNotPublishedError } from '../season.js';
import type { Adapter, Session } from '../types.js';
import { isUpcoming } from '../upcoming.js';

// Ersatzquelle für die Lücke zwischen zwei Saisons: Die Hauptquelle (z.B.
// sportstimes für Formel E, die NLS-Website) veröffentlicht die neue Saison
// oft erst Wochen nach toomuchracing. Solange die Hauptquelle erfolgreich,
// aber ohne kommende Termine liefert (oder noch gar keine Saison
// veröffentlicht hat), kommen die Renntage aus dem Ersatz-Adapter -- in der
// Regel 'date-only'. Sobald die Hauptquelle wieder kommende Termine hat,
// wird der Ersatz ignoriert.
//
// Ein echter Fehler der Hauptquelle wird bewusst NICHT ersetzt: dann behält
// index.ts den vorherigen Stand, der meist genauer ist (echte Uhrzeiten).
export function withFallback(primary: Adapter, fallback: Adapter, now: () => Date = () => new Date()): Adapter {
  return {
    series: primary.series,
    async fetchSessions(): Promise<Session[]> {
      let sessions: Session[] = [];
      try {
        sessions = await primary.fetchSessions();
      } catch (error) {
        if (!(error instanceof SeasonNotPublishedError)) throw error;
      }

      if (sessions.some((session) => isUpcoming(session, now()))) return sessions;

      const replacement = (await fallback.fetchSessions()).filter((session) => isUpcoming(session, now()));
      console.log(
        `[${primary.series}] Hauptquelle ohne kommende Termine, nutze ${replacement.length} Termine aus der Ersatzquelle`,
      );
      if (sessions.length === 0 && replacement.length === 0) {
        throw new Error('weder Haupt- noch Ersatzquelle liefern Termine');
      }
      return [...sessions, ...replacement];
    },
  };
}
