import { collectSeasons, fetchSeasonText } from '../season.js';
import type { Adapter, Session, SessionType } from '../types.js';

// sportstimes benennt Formel-E-Dateien nach dem Endjahr der Saison: 2026.json
// enthält Dez. 2025 bis Aug. 2026, die Saison 2026/27 steht also in 2027.json.
// Das deckt sich mit seasonYears() (laufendes + nächstes Jahr).
const feedUrl = (year: number) => `https://raw.githubusercontent.com/sportstimes/f1/main/_db/fe/${year}.json`;
const USER_AGENT = 'motorsport-calendar (https://github.com/SebastianKrell/motorsport-calendar)';

interface SportstimesRace {
  name: string;
  location: string;
  round: number;
  sessions: Record<string, string>;
}

interface SportstimesFile {
  races: SportstimesRace[];
}

// Feld-/Session-Namen anhand der tatsächlichen 2026.json verifiziert (nicht geraten).
const SESSION_TYPE_BY_KEY: Record<string, SessionType> = {
  practice1: 'fp',
  practice2: 'fp',
  practice3: 'fp',
  qualifying: 'quali',
  race: 'race',
};

async function fetchSeason(year: number): Promise<Session[]> {
  const data = JSON.parse(await fetchSeasonText(feedUrl(year), year, USER_AGENT)) as SportstimesFile;

  const sessions: Session[] = [];
  for (const race of data.races) {
    for (const [key, startUtc] of Object.entries(race.sessions)) {
      const sessionType = SESSION_TYPE_BY_KEY[key];
      if (!sessionType) {
        console.warn(`[fe] unbekannter Session-Key "${key}" bei "${race.name}", übersprungen`);
        continue;
      }
      sessions.push({
        series: 'fe',
        eventName: race.name,
        circuit: race.location,
        round: race.round,
        sessionType,
        startUtc,
        endUtc: null,
        source: 'api',
        confidence: 'exact',
      });
    }
  }
  return sessions;
}

export const formelEAdapter: Adapter = {
  series: 'fe',
  fetchSessions: () => collectSeasons('fe', fetchSeason),
};
