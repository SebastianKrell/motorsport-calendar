// Gemeinsame Saison-Logik für Adapter, deren Quelle pro Jahr eine eigene URL
// hat (z.B. ".../season/2027", "rennkalender-2027.html", "_db/f1/2027.json").
//
// Statt das Jahr fest einzutragen (und es zum Jahreswechsel zu vergessen,
// s. Ausfall im Dezember 2026: nur noch 5 von 24 Serien im Kalender), fragt
// jeder dieser Adapter immer das laufende UND das nächste Jahr ab. Ist die
// Folgesaison noch nicht veröffentlicht, ist das kein Fehler, sondern der
// Normalfall -- sie wird dann einfach übersprungen.

// Wird geworfen, wenn die Quelle für ein Saisonjahr (noch) nicht existiert.
export class SeasonNotPublishedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeasonNotPublishedError';
  }
}

// Laufendes und nächstes Kalenderjahr (UTC). Das Vorjahr wird bewusst nicht
// mehr abgefragt: dessen Sessions liegen am 1. Januar in der Vergangenheit
// und würden ohnehin vom Zeitfilter in index.ts verworfen.
export function seasonYears(now: Date = new Date()): number[] {
  const year = now.getUTCFullYear();
  return [year, year + 1];
}

// Lädt eine jahresspezifische URL. HTTP 404 bedeutet "Saison noch nicht
// veröffentlicht". Manche Seiten (z.B. motorsport-magazin.com) antworten auf
// ein unbekanntes Jahr nicht mit 404, sondern leiten still auf die aktuelle
// Saison um -- ohne diese Prüfung stünde die Saison dann doppelt im Kalender.
export async function fetchSeasonText(url: string, year: number, userAgent: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': userAgent } });
  if (res.status === 404) {
    throw new SeasonNotPublishedError(`HTTP 404 bei ${url}`);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} bei ${url}`);
  if (res.redirected && !res.url.includes(String(year))) {
    throw new SeasonNotPublishedError(`${url} leitet auf ${res.url} um`);
  }
  return res.text();
}

// Ruft fetchSeason für jedes Saisonjahr auf und führt die Ergebnisse
// zusammen. Ein noch nicht veröffentlichtes Jahr wird übersprungen; jeder
// andere Fehler bricht den ganzen Adapter ab, damit index.ts den vorherigen
// Stand behält, statt eine halb geladene Saison zu übernehmen. Ist gar kein
// Jahr veröffentlicht, ebenfalls Fehler (= vorherigen Stand behalten).
export async function collectSeasons<T>(
  label: string,
  fetchSeason: (year: number) => Promise<T[]>,
  now: Date = new Date(),
): Promise<T[]> {
  const years = seasonYears(now);
  const results: T[] = [];
  let publishedCount = 0;

  for (const year of years) {
    try {
      results.push(...(await fetchSeason(year)));
      publishedCount++;
    } catch (error) {
      if (!(error instanceof SeasonNotPublishedError)) throw error;
      console.log(`[${label}] Saison ${year} noch nicht veröffentlicht (${error.message}), übersprungen`);
    }
  }

  if (publishedCount === 0) {
    // Eigener Fehlertyp, damit adapters/fallback.ts auf eine Ersatzquelle
    // ausweichen kann; ohne Ersatz behandelt index.ts ihn wie jeden Fehler.
    throw new SeasonNotPublishedError(`keine der Saisons ${years.join('/')} veröffentlicht`);
  }
  return results;
}
