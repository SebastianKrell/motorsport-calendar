import type { DateTime } from 'luxon';
import { isBroadcasterInfoUncertain, isFreeBroadcaster } from '../broadcasterInfo';
import { broadcasterLabel, UI_TEXT, type Language } from '../i18n';
import { isPast } from '../sessionStatus';
import type { Session } from '../types';

// Sender-Chips einer Session: kostenlose Angebote markiert, Links nur solange
// die Session nicht vorbei ist, plus "ohne Gewähr"-Hinweis mit Erklärung.
export function BroadcasterChips({ session, now, language }: { session: Session; now: DateTime; language: Language }) {
  const text = UI_TEXT[language];
  const past = isPast(session, now);
  return (
    <>
      {session.broadcasters.map((broadcaster) => {
        const free = isFreeBroadcaster(broadcaster);
        const className = `calendar-chip${free ? ' calendar-chip-free' : ''}`;
        const content = (
          <>
            {free && (
              <span className="calendar-chip-free-mark" aria-label={text.free} title={text.free}>
                🆓
              </span>
            )}
            {broadcasterLabel(broadcaster.name, language)}
          </>
        );
        return broadcaster.url && !past ? (
          <a className={`${className} calendar-chip-link`} href={broadcaster.url} target="_blank" rel="noopener noreferrer" key={broadcaster.name}>
            {content}
          </a>
        ) : (
          <span className={className} key={broadcaster.name}>
            {content}
          </span>
        );
      })}
      {session.broadcasters.length > 0 && isBroadcasterInfoUncertain(session, now) && (
        <span className="calendar-chip calendar-chip-stale" title={text.unverifiedHint} aria-label={`${text.unverified}: ${text.unverifiedHint}`} tabIndex={0}>
          {text.unverified} ⓘ
        </span>
      )}
    </>
  );
}
