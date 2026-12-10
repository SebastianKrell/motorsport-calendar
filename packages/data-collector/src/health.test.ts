import { describe, expect, it } from 'vitest';
import { summarizeHealth, type AdapterReport } from './health.js';

function report(adapters: AdapterReport[]) {
  return summarizeHealth({ generatedAt: '2026-12-10T05:00:00.000Z', adapters });
}

describe('summarizeHealth', () => {
  it('meldet keine Probleme, wenn nur die Folgesaison fehlt', () => {
    const result = report([
      { series: 'f1', status: 'ok', fetched: 240, upcoming: 120 },
      { series: 'nls', status: 'ok', fetched: 16, upcoming: 0 },
    ]);
    expect(result.hasProblems).toBe(false);
    expect(result.markdown).toContain('Keine kommenden Termine');
    expect(result.markdown).toContain('`nls`');
  });

  it('meldet gescheiterte Adapter mit Fehlermeldung', () => {
    const result = report([{ series: 'wec', status: 'failed', fetched: 0, upcoming: 0, error: 'HTTP 500' }]);
    expect(result.hasProblems).toBe(true);
    expect(result.markdown).toContain('`wec`: HTTP 500');
  });

  it('meldet Adapter, die gar keine Sessions liefern', () => {
    const result = report([{ series: 'dtm', status: 'ok', fetched: 0, upcoming: 0 }]);
    expect(result.hasProblems).toBe(true);
    expect(result.markdown).toContain('gar keine Sessions');
  });
});
