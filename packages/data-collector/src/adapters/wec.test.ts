import { afterEach, describe, expect, it, vi } from 'vitest';
import { dateOnlyRaces, wecAdapter } from './wec.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('WEC-Adapter', () => {
  it('verwendet die Strecken-Zeitzone und Endzeit aus dem offiziellen ICS-Export', async () => {
    const raceUrl = 'https://www.fiawec.com/en/race/lone-star-le-mans-2026';
    const eventHtml = `
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "SportsEvent",
        "name": "WEC Lone Star Le Mans 2026",
        "location": { "name": "Circuit des Amériques" },
        "subEvent": [{
          "@type": "SportsEvent",
          "name": "Race - Lone Star Le Mans",
          "startDate": "2026-09-06T13:00:00+02:00"
        }]
      }
      </script>
      <a href="/en/race/calendar/4953">Add to calendar</a>`;
    const calendar = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:session-7822@www.fiawec.com
SUMMARY:Lone Star Le Mans - Race
DTSTART;TZID=America/Chicago:20260906T130000
DTEND;TZID=America/Chicago:20260906T190000
END:VEVENT
END:VCALENDAR`;

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-01T00:00:00Z'));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith('/en/season/2026')) {
          return new Response('<a href="/en/race/lone-star-le-mans-2026">Race</a>');
        }
        if (url === raceUrl) return new Response(eventHtml);
        if (url.endsWith('/en/race/calendar/4953')) return new Response(calendar);
        return new Response('', { status: 404 });
      }),
    );

    await expect(wecAdapter.fetchSessions()).resolves.toEqual([
      expect.objectContaining({
        eventName: 'Lone Star Le Mans',
        sessionType: 'race',
        startUtc: '2026-09-06T18:00:00.000Z',
        endUtc: '2026-09-07T00:00:00.000Z',
      }),
    ]);
  });

  it('nutzt nur den Renntag (date-only), solange der ICS-Export fehlt', () => {
    const event = {
      '@type': 'SportsEvent',
      name: 'WEC Qatar 1812km 2027',
      subEvent: [
        { name: 'Free Practice 1 - Qatar 1812km', startDate: '2027-03-25T00:00:00+01:00' },
        { name: 'Race - Qatar 1812km', startDate: '2027-03-27T13:00:00+01:00' },
      ],
    };
    expect(dateOnlyRaces(event, 'Lusail')).toEqual([
      {
        series: 'wec',
        eventName: 'Qatar 1812km',
        circuit: 'Lusail',
        round: null,
        sessionType: 'race',
        startUtc: '2027-03-27T00:00:00.000Z',
        endUtc: null,
        source: 'scrape',
        confidence: 'date-only',
      },
    ]);
  });
});
