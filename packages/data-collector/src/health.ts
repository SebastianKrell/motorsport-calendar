import type { SeriesId } from './types.js';

// Ergebnis eines Adapter-Laufs, von index.ts in den Collect-Report geschrieben.
export interface AdapterReport {
  series: SeriesId;
  status: 'ok' | 'failed';
  fetched: number; // vom Adapter gelieferte Sessions (inkl. vergangener)
  upcoming: number; // davon nach Zeitfilter + Dedup in sessions.json gelandet
  error?: string;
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
  if (withoutUpcoming.length > 0) {
    lines.push('### ℹ️ Keine kommenden Termine (Saison vorbei / Folgesaison noch nicht veröffentlicht)', '');
    lines.push(withoutUpcoming.map((a) => `\`${a.series}\``).join(', '), '');
  }

  lines.push('| Serie | Status | abgerufen | kommend |', '|-|-|-|-|');
  for (const a of report.adapters) {
    lines.push(`| \`${a.series}\` | ${a.status === 'ok' ? '✅' : '❌'} | ${a.fetched} | ${a.upcoming} |`);
  }

  return { hasProblems: failed.length > 0 || empty.length > 0, markdown: lines.join('\n') + '\n' };
}
