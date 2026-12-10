import { afterEach, describe, expect, it, vi } from 'vitest';
import { collectSeasons, fetchSeasonText, SeasonNotPublishedError, seasonYears } from './season.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function redirectedResponse(body: string, finalUrl: string): Response {
  const response = new Response(body);
  Object.defineProperty(response, 'redirected', { value: true });
  Object.defineProperty(response, 'url', { value: finalUrl });
  return response;
}

describe('seasonYears', () => {
  it('returns the current and the next UTC year', () => {
    expect(seasonYears(new Date('2026-12-10T12:00:00Z'))).toEqual([2026, 2027]);
    expect(seasonYears(new Date('2027-01-01T00:30:00Z'))).toEqual([2027, 2028]);
  });
});

describe('fetchSeasonText', () => {
  it('treats HTTP 404 as an unpublished season', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    await expect(fetchSeasonText('https://example.com/season/2028', 2028, 'ua')).rejects.toBeInstanceOf(
      SeasonNotPublishedError,
    );
  });

  it('treats a redirect to another season as unpublished', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => redirectedResponse('<html>2027</html>', 'https://example.com/rennkalender-2027.html')),
    );
    await expect(
      fetchSeasonText('https://example.com/rennkalender-2028.html', 2028, 'ua'),
    ).rejects.toBeInstanceOf(SeasonNotPublishedError);
  });

  it('accepts a redirect that stays within the requested season', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => redirectedResponse('ok', 'https://www.example.com/season/2027/')));
    await expect(fetchSeasonText('https://example.com/season/2027', 2027, 'ua')).resolves.toBe('ok');
  });

  it('reports other HTTP errors as real failures', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    const result = fetchSeasonText('https://example.com/season/2027', 2027, 'ua');
    await expect(result).rejects.toThrow('HTTP 503');
    await expect(result).rejects.not.toBeInstanceOf(SeasonNotPublishedError);
  });
});

describe('collectSeasons', () => {
  const now = new Date('2026-12-10T00:00:00Z');

  it('merges all published seasons', async () => {
    const result = await collectSeasons('test', async (year) => [`${year}-a`, `${year}-b`], now);
    expect(result).toEqual(['2026-a', '2026-b', '2027-a', '2027-b']);
  });

  it('skips a season that is not yet published', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const result = await collectSeasons(
      'test',
      async (year) => {
        if (year === 2027) throw new SeasonNotPublishedError('404');
        return [String(year)];
      },
      now,
    );
    expect(result).toEqual(['2026']);
  });

  it('fails when no season is published, so the previous data is kept', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await expect(
      collectSeasons(
        'test',
        async () => {
          throw new SeasonNotPublishedError('404');
        },
        now,
      ),
    ).rejects.toThrow('keine der Saisons 2026/2027');
  });

  it('fails on real errors instead of returning a partial season set', async () => {
    await expect(
      collectSeasons(
        'test',
        async (year) => {
          if (year === 2026) throw new Error('HTTP 500');
          return ['2027'];
        },
        now,
      ),
    ).rejects.toThrow('HTTP 500');
  });
});
