// Spiegelt das Datenmodell aus packages/data-collector/src/types.ts.
// Bewusst dupliziert statt geteilt: das Frontend konsumiert nur die
// generierte JSON-Datei, kein TS-Import über Paketgrenzen nötig.

export type SeriesId =
  | 'f1'
  | 'fe'
  | 'nls'
  | 'wec'
  | 'imsa'
  | 'gtwc_europe'
  | 'dtm'
  | 'adac_gt_masters'
  | 'porsche_carrera_cup_de'
  | 'igtc'
  | 'gtwc_america'
  | 'gtwc_asia'
  | 'gtwc_australia'
  | 'british_gt'
  | 'gt_open'
  | 'creventic_24h'
  | 'super_gt'
  | 'gt2_gt4_europe'
  | 'gt_gt4_america'
  | 'elms'
  | 'asian_le_mans'
  | 'michelin_le_mans_cup'
  | 'adac_1000km_nuerburgring'
  | 'goodwood_festival_of_speed';

export interface Broadcaster {
  name: string;
  type: string;
  url?: string;
}

export type SessionType = 'fp' | 'sprint_quali' | 'quali' | 'sprint' | 'race' | 'event';

export interface Session {
  series: SeriesId;
  eventName: string;
  circuit: string;
  round: number | null;
  sessionType: SessionType;
  startUtc: string;
  endUtc: string | null;
  source: 'api' | 'ics' | 'scrape' | 'manual';
  confidence: 'exact' | 'date-only';
  broadcasters: Broadcaster[];
  broadcastersVerifiedAt: string | null;
  /** Ältere sessions.json-Stände haben das Feld noch nicht. */
  broadcastersUnverified?: boolean;
}

export interface SessionsFile {
  generatedAt: string;
  sessions: Session[];
}
