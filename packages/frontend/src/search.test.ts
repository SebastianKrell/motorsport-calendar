import { describe, expect, it } from 'vitest';
import { matchesSearch } from './search';
import type { Session } from './types';

const session: Session = {
  series: 'nls',
  eventName: 'ADAC 24h Nürburgring',
  circuit: 'Nürburgring Nordschleife',
  round: null,
  sessionType: 'race',
  startUtc: '2027-05-15T14:00:00Z',
  endUtc: null,
  source: 'manual',
  confidence: 'exact',
  broadcasters: [],
  broadcastersVerifiedAt: null,
};

describe('matchesSearch', () => {
  it('ignores case and accents', () => {
    expect(matchesSearch(session, 'nurburgring')).toBe(true);
    expect(matchesSearch(session, 'NORDSCHLEIFE')).toBe(true);
  });

  it('requires every term to match', () => {
    expect(matchesSearch(session, '24h nordschleife')).toBe(true);
    expect(matchesSearch(session, '24h spa')).toBe(false);
  });

  it('matches everything for an empty query', () => {
    expect(matchesSearch(session, '   ')).toBe(true);
  });
});
