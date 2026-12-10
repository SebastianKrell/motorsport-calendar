import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import type { Broadcaster, SeriesId, Session, SessionType } from './types.js';

interface BroadcasterEntry {
  broadcasters: Broadcaster[];
  verifiedAt: string;
  unverified?: boolean;
}

// Ausnahme vom Serien-Default. Beide Bedingungen sind optional und werden
// UND-verknüpft; der erste passende Eintrag gewinnt, sonst gilt "default".
//   match:        Teilstring-Match gegen eventName, case-insensitive
//   sessionTypes: gilt nur für diese Sessiontypen (fp, sprint_quali, quali,
//                 sprint, race, event) -- z.B. wenn ein Free-TV-Sender nur
//                 Qualifying und Rennen zeigt, die Trainings aber nicht.
interface BroadcasterEventException extends BroadcasterEntry {
  match?: string;
  sessionTypes?: SessionType[];
}

function exceptionApplies(
  exception: BroadcasterEventException,
  session: Pick<Session, 'eventName' | 'sessionType'>,
): boolean {
  if (exception.match && !session.eventName.toLowerCase().includes(exception.match.toLowerCase())) return false;
  if (exception.sessionTypes && !exception.sessionTypes.includes(session.sessionType)) return false;
  return true;
}

interface BroadcasterSeriesConfig {
  default: BroadcasterEntry;
  events?: BroadcasterEventException[];
}

type BroadcasterConfig = Partial<Record<SeriesId, BroadcasterSeriesConfig>>;

export async function loadBroadcasterConfig(path: string): Promise<BroadcasterConfig> {
  const raw = await readFile(path, 'utf-8');
  return (parse(raw) ?? {}) as BroadcasterConfig;
}

export function resolveBroadcasters(
  config: BroadcasterConfig,
  session: Pick<Session, 'series' | 'eventName' | 'sessionType'>,
): { broadcasters: Broadcaster[]; verifiedAt: string | null; unverified: boolean } {
  const seriesConfig = config[session.series];
  if (!seriesConfig) {
    return { broadcasters: [], verifiedAt: null, unverified: false };
  }

  const exception = seriesConfig.events?.find((event) => exceptionApplies(event, session));
  const entry = exception ?? seriesConfig.default;

  // unverified: true (s. broadcasters.yaml) = Zuordnung ist ausdrücklich
  // unbestätigt -- das Frontend zeigt dann unabhängig vom Datum "ohne Gewähr".
  return { broadcasters: entry.broadcasters, verifiedAt: entry.verifiedAt, unverified: entry.unverified === true };
}
