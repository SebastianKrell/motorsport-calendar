import { describe, expect, it } from 'vitest';
import { buildIcsFeeds, describeSession } from './icsFeeds';
import type { Session } from './types';

const session = (overrides: Partial<Session>): Session => ({
  series: 'wec',
  eventName: '24 Hours of Le Mans',
  circuit: 'Circuit de la Sarthe',
  round: null,
  sessionType: 'race',
  startUtc: '2027-06-12T14:00:00.000Z',
  endUtc: '2027-06-13T14:00:00.000Z',
  source: 'scrape',
  confidence: 'exact',
  broadcasters: [{ name: 'Eurosport', type: 'pay', url: 'https://www.eurosport.de' }, { name: 'RTL Nitro', type: 'free-tv' }],
  broadcastersVerifiedAt: '2026-08-21',
  ...overrides,
});

describe('buildIcsFeeds', () => {
  it('creates one feed per series plus an all-series feed', () => {
    const feeds = buildIcsFeeds([session({}), session({ series: 'f1', eventName: 'Monaco Grand Prix' })]);
    expect([...feeds.keys()].sort()).toEqual([
      'alle-erinnerung.ics',
      'alle.ics',
      'f1-erinnerung.ics',
      'f1.ics',
      'wec-erinnerung.ics',
      'wec.ics',
    ]);
    expect(feeds.get('wec.ics')).not.toContain('VALARM');
    expect(feeds.get('wec-erinnerung.ics')).toContain('TRIGGER:-PT30M');
    expect(feeds.get('wec-erinnerung.ics')).toContain('X-WR-CALNAME:WEC · Motorsport-Kalender (mit Erinnerung)');
    expect(feeds.get('wec.ics')).toContain('X-WR-CALNAME:WEC · Motorsport-Kalender');
    expect(feeds.get('wec.ics')).not.toContain('Monaco');
    expect(feeds.get('alle.ics')?.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });
});

describe('describeSession', () => {
  it('lists the German broadcasters with links', () => {
    expect(describeSession(session({}), 'de')).toContain('• Eurosport: https://www.eurosport.de\n• RTL Nitro');
  });

  it('says the time is unknown for date-only sessions', () => {
    expect(describeSession(session({ confidence: 'date-only' }), 'de')).toContain('Uhrzeit noch nicht bekannt.');
  });
});
