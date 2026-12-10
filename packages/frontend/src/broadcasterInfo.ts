import { DateTime } from 'luxon';
import type { Broadcaster, Session } from './types';

const VERIFIED_STALE_AFTER_DAYS = 60;
// Ohne Abo/Kosten zu sehen (s. broadcasters.yaml, Feld "type").
const FREE_BROADCASTER_TYPES = new Set(['free-tv', 'free-stream']);

export function isFreeBroadcaster(broadcaster: Broadcaster): boolean {
  return FREE_BROADCASTER_TYPES.has(broadcaster.type);
}

export function hasFreeBroadcaster(session: Session): boolean {
  return session.broadcasters.some(isFreeBroadcaster);
}

// "ohne Gewähr": in broadcasters.yaml ausdrücklich als unbestätigt markiert
// oder seit mehr als 60 Tagen nicht mehr geprüft (CLAUDE.md, Pflegehinweis).
export function isBroadcasterInfoUncertain(session: Session, now: DateTime = DateTime.now()): boolean {
  if (session.broadcastersUnverified) return true;
  if (!session.broadcastersVerifiedAt) return true;
  return now.diff(DateTime.fromISO(session.broadcastersVerifiedAt), 'days').days > VERIFIED_STALE_AFTER_DAYS;
}
