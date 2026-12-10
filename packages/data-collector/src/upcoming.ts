import type { Session } from './types.js';

// 24h Kulanz nach Sessionbeginn, da ICS-Einträgen oft kein endUtc vorliegt
// und Rennen über Mitternacht laufen können (Le Mans, N24, ...).
export const GRACE_PERIOD_MS = 24 * 60 * 60 * 1000;

export function isUpcoming(session: Pick<Session, 'startUtc' | 'endUtc'>, now: Date = new Date()): boolean {
  const reference = session.endUtc ?? session.startUtc;
  return new Date(reference).getTime() >= now.getTime() - GRACE_PERIOD_MS;
}
