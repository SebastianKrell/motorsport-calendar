import type { SessionType, SeriesId } from './types';

// Filter als Query-Parameter, damit sich eine Ansicht teilen/bookmarken lässt
// (z.B. ?series=wec,imsa&free=1). Nur Abweichungen vom Standard landen in der
// URL, damit die Startseite ohne Parameter auskommt.
export interface UrlFilterState {
  series: SeriesId[] | null; // null = alle Serien
  sessionTypes: SessionType[] | null; // null = Standard (Rennen + Events)
  view: ViewMode | null; // null = gespeicherte Ansicht
  freeOnly: boolean;
  query: string;
}

export type ViewMode = 'calendar' | 'agenda' | 'week';

function parseList(value: string | null): string[] | null {
  if (value === null) return null;
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

export function parseUrlFilters(search: string): UrlFilterState {
  const params = new URLSearchParams(search);
  const view = params.get('view');
  return {
    series: parseList(params.get('series')) as SeriesId[] | null,
    sessionTypes: parseList(params.get('types')) as SessionType[] | null,
    view: view === 'agenda' || view === 'calendar' || view === 'week' ? view : null,
    freeOnly: params.get('free') === '1',
    query: params.get('q')?.trim() ?? '',
  };
}

export function buildUrlSearch(
  state: { series: Set<SeriesId>; sessionTypes: Set<SessionType>; view: ViewMode; freeOnly: boolean; query?: string },
  defaults: { allSeries: SeriesId[]; sessionTypes: SessionType[] },
): string {
  const params = new URLSearchParams();
  const sameSet = <T,>(a: Set<T>, b: T[]) => a.size === b.length && b.every((item) => a.has(item));

  if (!sameSet(state.series, defaults.allSeries)) params.set('series', [...state.series].sort().join(','));
  if (!sameSet(state.sessionTypes, defaults.sessionTypes)) params.set('types', [...state.sessionTypes].join(','));
  if (state.view !== 'calendar') params.set('view', state.view);
  if (state.freeOnly) params.set('free', '1');
  if (state.query?.trim()) params.set('q', state.query.trim());

  const search = params.toString().replace(/%2C/g, ',');
  return search ? `?${search}` : '';
}
