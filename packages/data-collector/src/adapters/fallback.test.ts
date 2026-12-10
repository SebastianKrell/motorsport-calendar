import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeasonNotPublishedError } from '../season.js';
import type { Adapter, Session } from '../types.js';
import { withFallback } from './fallback.js';

const now = () => new Date('2026-12-10T12:00:00Z');

function session(startUtc: string, confidence: Session['confidence'] = 'exact'): Session {
  return {
    series: 'fe',
    eventName: 'Test ePrix',
    circuit: 'Test',
    round: null,
    sessionType: 'race',
    startUtc,
    endUtc: null,
    source: confidence === 'exact' ? 'api' : 'ics',
    confidence,
  };
}

const adapter = (result: Session[] | Error): Adapter => ({
  series: 'fe',
  fetchSessions: async () => {
    if (result instanceof Error) throw result;
    return result;
  },
});

afterEach(() => vi.restoreAllMocks());

describe('withFallback', () => {
  it('nutzt die Hauptquelle, solange sie kommende Termine hat', async () => {
    const fallback = { series: 'fe' as const, fetchSessions: vi.fn() };
    const result = await withFallback(adapter([session('2027-01-16T20:00:00Z')]), fallback, now).fetchSessions();
    expect(result).toHaveLength(1);
    expect(fallback.fetchSessions).not.toHaveBeenCalled();
  });

  it('ergänzt kommende Ersatz-Termine, wenn die Hauptquelle nur Vergangenes hat', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const result = await withFallback(
      adapter([session('2026-08-16T14:05:00Z')]),
      adapter([session('2026-05-01T00:00:00Z', 'date-only'), session('2027-01-16T00:00:00Z', 'date-only')]),
      now,
    ).fetchSessions();
    expect(result.map((s) => s.startUtc)).toEqual(['2026-08-16T14:05:00Z', '2027-01-16T00:00:00Z']);
  });

  it('weicht aus, wenn die Hauptquelle noch keine Saison veröffentlicht hat', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const result = await withFallback(
      adapter(new SeasonNotPublishedError('404')),
      adapter([session('2027-01-16T00:00:00Z', 'date-only')]),
      now,
    ).fetchSessions();
    expect(result).toHaveLength(1);
  });

  it('reicht echte Fehler der Hauptquelle durch (alter Stand bleibt)', async () => {
    await expect(
      withFallback(adapter(new Error('HTTP 500')), adapter([session('2027-01-16T00:00:00Z')]), now).fetchSessions(),
    ).rejects.toThrow('HTTP 500');
  });
});
