import { useState } from 'react';
import type { DateTime } from 'luxon';
import { SESSION_TYPE_LABELS } from '../i18n';
import { formatTrackTime } from '../formatSessionTime';
import { getCircuitCountry } from '../circuitFlags';
import { DEFAULT_TIME_ZONE } from '../timeZones';
import type { Session } from '../types';
import { eventTitle, isRace, localStart, seriesName, startGroups, timetableZoneNote, type weekDays } from './schedule';
import { Viewing } from './Viewing';
import { RaceHost } from './RaceHost';

type Days = ReturnType<typeof weekDays>;
const dayIds = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];

function SessionList({ sessions, asOf }: { sessions: Session[]; asOf: DateTime }) {
  const { timed, untimed } = startGroups(sessions);
  function rows(group: Session[]) {
    return <ul className="board-rows">{group.map((s, i) => {
      const trackTime = formatTrackTime(s, DEFAULT_TIME_ZONE, 'de');
      const label = <><span className="slot-time">{s.confidence === 'exact'
        ? <time dateTime={s.startUtc}>{localStart(s).toFormat('HH:mm')}</time> : <span aria-hidden="true">—</span>}</span>
        <span className="slot-series">{seriesName(s)}</span>
        <span className="slot-name"><strong>{s.sessionType !== 'race' && <small>{SESSION_TYPE_LABELS.de[s.sessionType]} · </small>}{eventTitle(s)}</strong>
          {isRace(s) && <RaceHost country={getCircuitCountry(s.circuit)} />}</span></>;
      return <li key={`${s.startUtc}-${s.series}-${s.eventName}-${i}`}>{isRace(s)
        ? <details className="race-info"><summary className="board-row">{label}<span className="visually-hidden"> · Übertragung</span><span className="expand" aria-hidden="true">+</span></summary>
          <div className="board-info">{trackTime && <p>{trackTime} an der Strecke</p>}<Viewing session={s} edition={asOf} /></div>
        </details>
        : <div className="board-row">{label}</div>}
      </li>;
    })}</ul>;
  }
  return <>{timed.length > 0 && rows(timed)}
    {untimed.length > 0 && <section className="untimed"><h3>Startzeit noch offen</h3><p>Nach Rennserie, nicht nach Startreihenfolge.</p>
      {rows(untimed)}</section>}</>;
}

export function WeekendBoard({ days, asOf, defaultDay, pinned }: { days: Days; asOf: DateTime; defaultDay: number; pinned: boolean }) {
  const [index, setIndex] = useState(() => {
    const requested = pinned && new URLSearchParams(window.location.search).get('day');
    const i = days.findIndex((d) => dayIds[d.date.weekday - 1] === requested);
    return i < 0 ? defaultDay : i;
  });
  const day = days[index];
  function selectDay(i: number) {
    setIndex(i);
    if (!pinned) return;
    const url = new URL(window.location.href);
    url.searchParams.set('day', dayIds[days[i].date.weekday - 1]);
    window.history.replaceState(null, '', url);
  }
  return <section className="weekend-board" id="programm" aria-label="Tagesprogramm">
    <fieldset className="day-picker"><legend className="visually-hidden">Programmtag wählen</legend>
      {days.map((d, i) => <label key={d.date.weekday} className={i === index ? 'selected' : undefined}>
        <input type="radio" name="programmtag" value={dayIds[d.date.weekday - 1]} checked={i === index} onChange={() => selectDay(i)} aria-controls="day-programme" />
        <span>{d.date.toFormat('cccc')}</span><small>{d.races.length} Rennen</small>
      </label>)}
    </fieldset>
    <div id="day-programme" key={index}>
      <div className="board-heading"><p className="section-label"><span>01</span> Tagesprogramm</p>
        <h2>{day.date.toFormat('cccc, d. LLLL')}</h2>
        <p className="sub">{day.races.length ? `${timetableZoneNote(day.date)} Rennen für Übertragungsinfos aufklappen.`
          : day.other.length ? `Kein Rennstart. ${timetableZoneNote(day.date)}` : 'Für diesen Tag sind keine Sessions eingetragen.'}</p>
      </div>
      {day.races.length > 0 && <SessionList sessions={day.races} asOf={asOf} />}
      {day.other.length > 0 && (day.races.length > 0
        ? <details className="other-sessions"><summary>Weitere Sessions ({day.other.length}) · {Array.from(new Set(day.other.map((s) => SESSION_TYPE_LABELS.de[s.sessionType]))).join(', ')} <span className="expand" aria-hidden="true">+</span></summary><SessionList sessions={day.other} asOf={asOf} /></details>
        : <SessionList sessions={day.other} asOf={asOf} />)}
      {!pinned && <a className="day-link" href={`?weekend=${day.date.toISODate()}&day=${dayIds[day.date.weekday - 1]}`}>Direktlink zu diesem Programmtag</a>}
    </div>
  </section>;
}
