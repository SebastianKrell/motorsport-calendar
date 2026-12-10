import type { SeriesId } from './types.js';

// Ergebnis eines Adapter-Laufs, von index.ts in den Collect-Report geschrieben.
export interface AdapterReport {
  series: SeriesId;
  status: 'ok' | 'failed';
  fetched: number; // vom Adapter gelieferte Sessions (inkl. vergangener)
  upcoming: number; // davon nach Zeitfilter + Dedup in sessions.json gelandet
  upcomingExact?: number; // davon mit echter Uhrzeit
  previousUpcoming?: number; // Vortag: Termine, die jetzt noch anstehen
  previousUpcomingExact?: number;
  error?: string;
}

// Ab welcher Größe ein Rückgang auffällt -- bei 1-3 Terminen ist ein
// abgesagtes Rennen schon "-50 %" und kein Hinweis auf eine kaputte Quelle.
const DROP_MIN_PREVIOUS = 4;
const DROP_RATIO = 0.5;

function hasDropped(a: AdapterReport): boolean {
  const before = a.previousUpcoming ?? 0;
  return a.status === 'ok' && before >= DROP_MIN_PREVIOUS && a.upcoming < before * DROP_RATIO;
}

// Hatte die Serie gestern noch echte Uhrzeiten und heute nur noch Termine
// ohne Uhrzeit, ist meist die Zeitplan-Tabelle der Quelle umgebaut worden.
function hasLostTimes(a: AdapterReport): boolean {
  return a.status === 'ok' && (a.previousUpcomingExact ?? 0) > 0 && a.upcoming > 0 && a.upcomingExact === 0;
}

export interface CollectReport {
  generatedAt: string;
  adapters: AdapterReport[];
}

export interface HealthSummary {
  hasProblems: boolean;
  markdown: string;
}

// Ein Problem ist, was auf eine kaputte Quelle hindeutet: der Adapter ist
// gescheitert (index.ts behält dann den alten Stand -- der veraltet still,
// s. Ausfall im Dezember 2026) oder er liefert gar keine Sessions, auch keine
// vergangenen (typisch für ein geändertes Seitenlayout). "Keine kommenden
// Termine" allein ist in der Winterpause normal und nur ein Hinweis.
export function summarizeHealth(report: CollectReport): HealthSummary {
  const failed = report.adapters.filter((a) => a.status === 'failed');
  const empty = report.adapters.filter((a) => a.status === 'ok' && a.fetched === 0);
  const withoutUpcoming = report.adapters.filter((a) => a.status === 'ok' && a.fetched > 0 && a.upcoming === 0);
  const dropped = report.adapters.filter(hasDropped);
  const lostTimes = report.adapters.filter(hasLostTimes);

  const lines: string[] = [`Datenabruf vom ${report.generatedAt}`, ''];

  if (failed.length > 0) {
    lines.push('### ❌ Abruf fehlgeschlagen (alter Stand wird weiter angezeigt)', '');
    for (const a of failed) lines.push(`- \`${a.series}\`: ${a.error ?? 'unbekannter Fehler'}`);
    lines.push('');
  }
  if (empty.length > 0) {
    lines.push('### ⚠️ Quelle liefert gar keine Sessions (Layout geändert?)', '');
    for (const a of empty) lines.push(`- \`${a.series}\``);
    lines.push('');
  }
  if (dropped.length > 0) {
    lines.push('### ⚠️ Deutlich weniger kommende Termine als am Vortag', '');
    for (const a of dropped) lines.push(`- \`${a.series}\`: ${a.previousUpcoming} → ${a.upcoming}`);
    lines.push('');
  }
  if (lostTimes.length > 0) {
    lines.push('### ⚠️ Uhrzeiten verschwunden (nur noch Termine ohne Uhrzeit)', '');
    for (const a of lostTimes) lines.push(`- \`${a.series}\`: gestern ${a.previousUpcomingExact} mit Uhrzeit, heute 0`);
    lines.push('');
  }
  if (withoutUpcoming.length > 0) {
    lines.push('### ℹ️ Keine kommenden Termine (Saison vorbei / Folgesaison noch nicht veröffentlicht)', '');
    lines.push(withoutUpcoming.map((a) => `\`${a.series}\``).join(', '), '');
  }

  lines.push('| Serie | Status | abgerufen | kommend | davon mit Uhrzeit | Vortag |', '|-|-|-|-|-|-|');
  for (const a of report.adapters) {
    const status = a.status === 'failed' ? '❌' : hasDropped(a) || hasLostTimes(a) ? '⚠️' : '✅';
    lines.push(
      `| \`${a.series}\` | ${status} | ${a.fetched} | ${a.upcoming} | ${a.upcomingExact ?? '–'} | ${a.previousUpcoming ?? '–'} |`,
    );
  }

  const hasProblems = failed.length > 0 || empty.length > 0 || dropped.length > 0 || lostTimes.length > 0;
  return { hasProblems, markdown: lines.join('\n') + '\n' };
}
