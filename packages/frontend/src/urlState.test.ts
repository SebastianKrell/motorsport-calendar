import { describe, expect, it } from 'vitest';
import { buildUrlSearch, parseUrlFilters } from './urlState';
import type { SessionType, SeriesId } from './types';

const defaults = { allSeries: ['f1', 'imsa', 'wec'] as SeriesId[], sessionTypes: ['race', 'event'] as SessionType[] };

describe('URL-Filter', () => {
  it('lässt Standardwerte weg', () => {
    const search = buildUrlSearch(
      { series: new Set(defaults.allSeries), sessionTypes: new Set(defaults.sessionTypes), view: 'calendar', freeOnly: false },
      defaults,
    );
    expect(search).toBe('');
  });

  it('schreibt Abweichungen lesbar in die URL und liest sie wieder', () => {
    const search = buildUrlSearch(
      { series: new Set(['wec', 'imsa'] as SeriesId[]), sessionTypes: new Set(['quali', 'race'] as SessionType[]), view: 'agenda', freeOnly: true },
      defaults,
    );
    expect(search).toBe('?series=imsa,wec&types=quali,race&view=agenda&free=1');
    expect(parseUrlFilters(search)).toEqual({
      series: ['imsa', 'wec'],
      sessionTypes: ['quali', 'race'],
      view: 'agenda',
      freeOnly: true,
      query: '',
    });
  });

  it('übernimmt Wochenansicht und Suchbegriff', () => {
    const search = buildUrlSearch(
      { series: new Set(defaults.allSeries), sessionTypes: new Set(defaults.sessionTypes), view: 'week', freeOnly: false, query: ' Spa ' },
      defaults,
    );
    expect(search).toBe('?view=week&q=Spa');
    expect(parseUrlFilters(search)).toMatchObject({ view: 'week', query: 'Spa' });
  });

  it('liefert ohne Parameter "kein Filter"', () => {
    expect(parseUrlFilters('')).toEqual({ series: null, sessionTypes: null, view: null, freeOnly: false, query: '' });
  });
});
