import { DateTime, Interval } from 'luxon';
import { getCircuitFlag, getCircuitTimeZone } from '../circuitFlags';
import { PixelStripes } from '../components/SiteHeader';
import { SESSION_TYPE_LABELS } from '../i18n';
import { DEFAULT_TIME_ZONE } from '../timeZones';
import type { Session, SessionsFile } from '../types';
import { buildProgramme, eventTitle as title, isRace, localStart, seriesName as series, timeline, weekendDays } from './schedule';
import { Viewing } from './Viewing';
import { WeekendBoard } from './WeekendBoard';

const calendar = './?view=calendar';
const arrow = <span aria-hidden="true">→</span>;
const seriesUrl = (s: Session) => `./?view=agenda&series=${encodeURIComponent(s.series)}`;

function Cover({ session }: { session: Session }) {
  const start = localStart(session);
  const hours = session.endUtc && session.confidence === 'exact'
    ? DateTime.fromISO(session.endUtc).diff(start, 'hours').hours : 0;
  const endurance = hours >= 1 && Number.isInteger(hours);
  const flag = getCircuitFlag(session.circuit);
  const country = flag && new Intl.DisplayNames('de', { type: 'region' }).of(
    [...flag].map((c) => String.fromCharCode(c.codePointAt(0)! - 127397)).join(''),
  );
  return <Poster top={['Rennplakat', start.toFormat('dd / MM / yy')]} number={endurance ? hours : start.toFormat('dd')}
    unit={endurance ? 'STD' : start.toFormat('LLL')} foot={[series(session), country || 'Motorsport']} />;
}

function Poster({ top, number, unit, foot }: { top: [string, string]; number: number | string; unit: string; foot: [string, string] }) {
  return <aside className="cover" aria-hidden="true">
    <svg className="cover-art" viewBox="0 0 500 360" preserveAspectRatio="xMidYMid slice" fill="none">
      <defs>
        <path id="bend" d="M-190 225H162C245 225 233 89 316 89H740" />
        <pattern id="dots" width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".7" fill="#f5cbc0" opacity=".4" />
        </pattern>
      </defs>
      <rect width="500" height="360" fill="#7a1f1f"/>
      <rect width="500" height="360" fill="url(#dots)" />
      <g transform="rotate(-22 250 180)">
        <use href="#bend" stroke="#45181d" strokeWidth="111" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <use key={i} href="#bend" transform={`translate(0 ${i * 7 - 21})`} stroke="#df927b" strokeWidth="2.4" />)}
      </g>
    </svg>
    <div className="cover-top"><span>{top[0]}</span><span>{top[1]}</span></div>
    <div className="cover-number"><b>{number}</b><span>{unit}</span></div>
    <div className="cover-foot"><span>{foot[0]}</span><span>{foot[1]}</span></div>
  </aside>;
}

function Headliner({ session, edition, onWeekend }: { session: Session; edition: DateTime; onWeekend: boolean }) {
  const start = localStart(session);
  const zone = getCircuitTimeZone(session.circuit);
  const track = zone ? start.setZone(zone) : null;
  return <section className="feature" aria-labelledby="race">
    <div className="feature-copy">
      <p className="label feature-kicker"><span className="square" /> {onWeekend ? 'Im Wochenendprogramm' : isRace(session) ? 'Das nächste Rennen' : 'Der nächste Termin'} <i>/</i> {series(session)}</p>
      <h1 id="race">{title(session)}</h1>
      <div className="when">
        <div><span className="label">{isRace(session) ? 'Renntag' : 'Datum'}</span><strong>{start.toFormat('cccc, d. LLLL yyyy')}</strong></div>
        <div><span className="label">{isRace(session) ? 'Rennstart' : 'Beginn'}</span>
          <strong>{session.confidence === 'exact' ? `${start.toFormat('HH:mm')} Uhr Berlin` : 'Uhrzeit noch offen'}</strong>
          {session.confidence === 'exact' && track && <small>{track.hasSame(start, 'day') ? '' : `${track.toFormat('ccc, d. LLL')} · `}{track.toFormat('HH:mm')} Uhr an der Strecke</small>}
        </div>
      </div>
      <Viewing session={session} edition={edition} />
    </div>
    <Cover session={session} />
  </section>;
}

type Row = ReturnType<typeof timeline>[number][number];
function RowList({ rows }: { rows: Row[] }) {
  return <ul className="slots">{rows.map(({ session, at, finish }, i) =>
    <li key={i}><time dateTime={session.confidence === 'exact' ? at.toISO()! : at.toISODate()!}>
      {session.confidence === 'exact' ? at.toFormat('HH:mm') : 'Zeit offen'}</time>
      <div><strong>{finish ? 'Zieleinlauf' : isRace(session) ? 'Rennstart' : SESSION_TYPE_LABELS.de[session.sessionType]}</strong> <span>{title(session)}</span></div>
    </li>)}</ul>;
}

function Day({ rows }: { rows: Row[] }) {
  const at = rows[0].at;
  const groups: Row[][] = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (row.session.sessionType === 'quali' && last?.[0].session.sessionType === 'quali'
      && last[0].session.eventName === row.session.eventName && last[0].session.series === row.session.series) last.push(row);
    else groups.push([row]);
  }
  return <div className="day"><h3>{at.toFormat('cccc')} <span>{at.toFormat('dd.MM.')}</span></h3>
    {groups.map((group, i) => group.length === 1 ? <RowList key={i} rows={group} /> :
      <details key={i} className="qualifying"><summary>
        <time>{group[0].session.confidence === 'exact' ? group[0].at.toFormat('HH:mm') : 'Zeit offen'}</time>
        <span>Qualifying <small> · {group.length} Starts</small></span><span className="expand" aria-hidden="true">+</span>
      </summary><RowList rows={group} /></details>)}
  </div>;
}

export function Programme({ data, reference }: { data: SessionsFile; reference: DateTime }) {
  const asOf = DateTime.fromISO(data.generatedAt).setZone(DEFAULT_TIME_ZONE);
  const { edition, weekend, entries, feature, lineup, nextEvents } = buildProgramme(data.sessions, reference);
  const selectors = weekendDays(entries, weekend.friday);
  const raceCount = selectors.reduce((n, day) => n + day.races.length, 0);
  const packed = raceCount >= 3;
  const otherStarts = selectors.flatMap((d) => d.other);
  const practiceCount = otherStarts.filter((s) => s.sessionType === 'fp').length;
  const qualifyingCount = otherStarts.filter((s) => s.sessionType === 'quali' || s.sessionType === 'sprint_quali').length;
  const days = timeline(lineup);
  const seriesEntries = [...new Map(data.sessions.map((s) => [s.series, s])).values()].sort((a, b) => series(a).localeCompare(series(b), 'de'));
  return <div className="sheet" id="oben">
    <a className="skip" href="#race">Zum Hauptprogramm springen</a>
    <header>
      <a className="brand" href="#oben" aria-label="Motorsport-Kalender, zum Seitenanfang"><PixelStripes />MOTORSPORT-KALENDER</a>
      <nav aria-label="Hauptnavigation"><a href="#programm" className="active">Programm</a><a href={calendar}>Kalender</a><a href="#serien">Serien</a></nav>
    </header>
    <main>
      <div className="mast"><span className="label">Das Wochenendprogramm</span>
        <span className="label">Ausgabe {String(edition.weekNumber).padStart(2, '0')} <i>/</i> {edition.weekYear}</span></div>
      {!packed && <p className="week-note"><b>{weekend.friday.toFormat('dd.MM.')}–{weekend.sunday.toFormat('dd.MM.')}</b>
        {entries.length ? 'Dieses Wochenende auf der Strecke.' : 'Rennpause an diesem Wochenende.'}</p>}
      {packed ? <section className="packed-lead" aria-labelledby="race">
        <div><p className="label feature-kicker"><span className="square" /> {Interval.fromDateTimes(weekend.friday, weekend.sunday).toLocaleString({ day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <h1 id="race">{raceCount} Rennen in drei Tagen.</h1>
          <p className="lead-facts">{new Set(entries.map((s) => s.series)).size} Rennserien <i>/</i> {practiceCount} {practiceCount === 1 ? 'Training' : 'Trainings'} <i>/</i> {qualifyingCount} {qualifyingCount === 1 ? 'Qualifying' : 'Qualifyings'}</p>
        </div>
        <Poster top={['Wochenendausgabe', `${edition.weekYear}`]} number={edition.weekNumber} unit="KW"
          foot={[weekend.friday.toFormat('dd.MM.'), weekend.sunday.toFormat('dd.MM.')]} />
      </section> : feature ? <Headliner session={feature} edition={asOf} onWeekend={entries.includes(feature)} /> :
        <h1 id="race">Noch keine weiteren Renntermine.</h1>}
      <div className={packed ? 'lower packed-lower' : 'lower'}>
        {packed ? <WeekendBoard days={selectors} asOf={asOf} defaultDay={Math.max(0, edition.weekday - 5)} /> : <section id="programm" className="lineup" aria-labelledby="lineup-title">
          <p className="section-label"><span>01</span> Der Zeitplan</p>
          <h2 id="lineup-title">Das Programm</h2>
          <p className="sub">{days.length ? `${days[0][0].at.toFormat('d. LLLL')} bis ${days[days.length - 1][0].at.toFormat('d. LLLL yyyy')} · Alle Zeiten in Berlin.` : 'Derzeit sind keine Sessions eingetragen.'}</p>
          {days.map((day) => <Day key={day[0].at.toISODate()} rows={day} />)}
        </section>}
        <aside className="next" aria-labelledby="next-title"><p className="section-label"><span>02</span> Die Vorschau</p><h2 id="next-title">Danach am Start</h2>
          {nextEvents.length ? <ol>{nextEvents.map((s) => <li key={`${s.series}:${s.eventName}`}><a href={`./?view=agenda&series=${s.series}&q=${encodeURIComponent(s.eventName)}`}>
            <span className="date-tile">{localStart(s).toFormat('dd')}<small>{localStart(s).toFormat('LLL')}</small></span>
            <span><small>{series(s)}</small><strong>{title(s)}</strong></span>{arrow}</a></li>)}</ol> : <p>Keine weiteren Rennen im Datenstand.</p>}
          <a className="calendar-button" href={calendar}>Zum vollständigen Kalender {arrow}</a>
        </aside>
      </div>
      <section id="serien" className="directory" aria-labelledby="series-title">
        <p className="section-label"><span>03</span> Das Verzeichnis</p><h2 id="series-title">Rennserien entdecken</h2>
        <p className="sub">Eine Serie auswählen, um ihre Termine im Kalender zu sehen.</p>
        <details><summary>Alle {seriesEntries.length} Serien anzeigen <span className="expand" aria-hidden="true">+</span></summary>
          <div className="series-links">{seriesEntries.map((s) => <a key={s.series} href={seriesUrl(s)}>{series(s)} {arrow}</a>)}</div>
        </details>
      </section>
    </main>
    <footer><span>Motorsport-Kalender · Programmvorschau</span>{reference.toMillis() !== asOf.toMillis() && <a href="./programm.html">Zur aktuellen Ausgabe</a>}<span>Datenstand: {asOf.toFormat('dd.MM.yyyy')}</span></footer>
  </div>;
}
