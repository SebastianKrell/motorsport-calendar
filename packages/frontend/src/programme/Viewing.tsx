import type { DateTime } from 'luxon';
import { isBroadcasterInfoUncertain } from '../broadcasterInfo';
import type { Session } from '../types';

export function Viewing({ session, edition }: { session: Session; edition: DateTime }) {
  const listings = session.broadcasters.filter((b) => !b.url);
  const uncertain = isBroadcasterInfoUncertain(session, edition);
  return <div className="viewing">
    <p className="label">Wo kann ich zuschauen?</p>
    {session.broadcasters.map((b) => b.url && <a className="channel" key={b.name} href={b.url}>
      {b.name.endsWith(' (YouTube)') && /^https:\/\/(?:www\.)?youtube\.com\//.test(b.url)
        ? `YouTube-Kanal der ${b.name.replace(' (YouTube)', '')}` : `${b.name}: Anbieterseite`} <span aria-hidden="true">↗</span>
    </a>)}
    <p>{uncertain && session.broadcasters.length > 0 ? 'Übertragung noch nicht bestätigt.' : ''}
      {listings.length > 0 && ` Ohne Direktlink: ${listings.map((b) => b.name).join(', ')}.`}
      {!session.broadcasters.length && 'Noch keine Sender oder Streams eingetragen.'}
    </p>
  </div>;
}
