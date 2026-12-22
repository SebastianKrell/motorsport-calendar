import { SERIES_LABELS } from './i18n';
import type { Session } from './types';

function normalize(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

// Freitextsuche über Event, Strecke und Seriennamen (beide Sprachen);
// akzent- und groß/klein-unabhängig, mehrere Wörter müssen alle passen.
export function matchesSearch(session: Session, query: string): boolean {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalize(
    [session.eventName, session.circuit, SERIES_LABELS.de[session.series], SERIES_LABELS.en[session.series]].join(' '),
  );
  return terms.every((term) => haystack.includes(term));
}
