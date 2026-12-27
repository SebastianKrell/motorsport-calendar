import type { SessionType } from './types';

// Scheduling estimates for timed sessions with no published finish.
export const DEFAULT_DURATION_MINUTES: Record<SessionType, number> = {
  fp: 90, sprint_quali: 45, quali: 60, sprint: 60, race: 180, event: 480,
};
