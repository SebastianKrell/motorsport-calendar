import { describe, expect, it } from 'vitest';
import { dateOnlyRaceDayUtc } from './dtm.js';

describe('dateOnlyRaceDayUtc', () => {
  it('behält das lokale Datum statt über UTC auf den Vortag zu rutschen', () => {
    expect(dateOnlyRaceDayUtc('2027-04-25T00:00:00+02:00')).toBe('2027-04-25T00:00:00.000Z');
  });

  it('liefert null bei einem ungültigen Datum', () => {
    expect(dateOnlyRaceDayUtc('kein Datum')).toBeNull();
  });
});
