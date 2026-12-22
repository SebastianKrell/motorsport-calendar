import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { getCircuitFlag } from '../circuitFlags';
import { SERIES_COLORS } from '../colors';
import { displayStart, formatTrackTime } from '../formatSessionTime';
import { localeFor, SERIES_LABELS, SESSION_TYPE_LABELS, UI_TEXT, type Language } from '../i18n';
import { isLive, isPast } from '../sessionStatus';
import { SESSION_TYPE_ICONS } from '../sessionTypeIcons';
import type { Session } from '../types';
import { BroadcasterChips } from './BroadcasterChips';

// Kompakte Mo–So-Ansicht einer Woche: beantwortet "was läuft dieses
// Wochenende und wo?" ohne Monatsraster. Nutzt die aktiven Filter, mit
// "Nur Favoriten" wird sie zur persönlichen Wochenübersicht.
export function WeekView({
  sessions,
  language,
  timeZone,
}: {
  sessions: Session[];
  language: Language;
  timeZone: string;
}) {
  const [now, setNow] = useState(() => DateTime.now());
  const [weekOffset, setWeekOffset] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setNow(DateTime.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const text = UI_TEXT[language];
  const locale = localeFor(language);
  const weekStart = now.setZone(timeZone).startOf('week').plus({ weeks: weekOffset });
  const days = Array.from({ length: 7 }, (_, index) => weekStart.plus({ days: index }));

  // Zuordnung über das Kalenderdatum: "date-only"-Termine haben keine Zone.
  const keys = new Set(days.map((day) => day.toISODate()));
  const sessionsByDay = new Map<string, Session[]>();
  for (const session of [...sessions].sort((a, b) => a.startUtc.localeCompare(b.startUtc))) {
    const key = displayStart(session, timeZone).toISODate() ?? '';
    if (keys.has(key)) sessionsByDay.set(key, [...(sessionsByDay.get(key) ?? []), session]);
  }

  const total = [...sessionsByDay.values()].reduce((sum, list) => sum + list.length, 0);

  // Leere Woche: zur nächsten Woche mit Terminen springen können.
  const lastKey = days[6].toISODate() ?? '';
  const nextSession = total > 0
    ? null
    : sessions
        .filter((session) => (displayStart(session, timeZone).toISODate() ?? '') > lastKey)
        .sort((a, b) => a.startUtc.localeCompare(b.startUtc))[0];
  const nextOffset = nextSession
    ? Math.round(displayStart(nextSession, timeZone).setZone(timeZone, { keepLocalTime: true }).startOf('week').diff(weekStart.startOf('day'), 'weeks').weeks)
    : null;
  const rangeFormat = language === 'de' ? 'dd.LL.' : 'dd LLL';

  return (
    <section className="week-view" aria-label={text.week}>
      <div className="calendar-nav week-view-nav">
        <button type="button" aria-label={text.previousWeek} onClick={() => setWeekOffset((value) => value - 1)}>
          ‹
        </button>
        <span className="calendar-month-label-group">
          <span className="calendar-month-label" aria-live="polite">
            {weekOffset === 0 ? `${text.thisWeek} · ` : ''}
            {weekStart.setLocale(locale).toFormat(rangeFormat)} – {weekStart.plus({ days: 6 }).setLocale(locale).toFormat(rangeFormat)}
          </span>
          {weekOffset !== 0 && (
            <button type="button" className="calendar-today-button" onClick={() => setWeekOffset(0)} aria-label={text.currentWeek} title={text.currentWeek}>
              📅
            </button>
          )}
        </span>
        <button type="button" aria-label={text.nextWeek} onClick={() => setWeekOffset((value) => value + 1)}>
          ›
        </button>
      </div>

      {total === 0 && (
        <p className="week-view-empty">
          {text.weekEmpty}
          {nextOffset !== null && nextOffset > 0 && (
            <>
              {' '}
              <button type="button" className="week-view-jump" onClick={() => setWeekOffset((value) => value + nextOffset)}>
                {text.nextEventsIn}: {displayStart(nextSession!, timeZone).setLocale(locale).toFormat(rangeFormat)} →
              </button>
            </>
          )}
        </p>
      )}

      <ol className="week-view-days">
        {days.map((day) => {
          const daySessions = sessionsByDay.get(day.toISODate() ?? '') ?? [];
          const isTodayColumn = day.hasSame(now.setZone(timeZone), 'day');
          return (
            <li className={`week-view-day${isTodayColumn ? ' is-today' : ''}${daySessions.length === 0 ? ' is-empty' : ''}`} key={day.toISODate()}>
              <h3 className="week-view-day-heading">
                {day.setLocale(locale).toFormat(language === 'de' ? 'ccc dd.LL.' : 'ccc dd LLL')}
                {isTodayColumn && <span className="week-view-today"> · {text.today}</span>}
              </h3>
              {daySessions.length === 0 ? (
                <span className="week-view-none" aria-hidden="true">
                  –
                </span>
              ) : (
                <ul className="week-view-sessions">
                  {daySessions.map((session, index) => {
                    const flag = getCircuitFlag(session.circuit);
                    const trackTime = formatTrackTime(session, timeZone, language);
                    const live = isLive(session, now);
                    return (
                      <li
                        className={`week-view-session${live ? ' is-live' : ''}${isPast(session, now) ? ' is-past' : ''}`}
                        style={{ borderLeftColor: SERIES_COLORS[session.series] }}
                        key={index}
                      >
                        <span className="week-view-time">
                          {live && <span className="calendar-chip-live-dot" />}
                          {session.confidence === 'exact' ? displayStart(session, timeZone).toFormat('HH:mm') : text.timePending}
                          {trackTime && <span className="week-view-track-time"> · {trackTime}</span>}
                        </span>
                        <span className="week-view-series">{SERIES_LABELS[language][session.series]}</span>
                        <span className="week-view-event">
                          {flag && <span className="week-view-flag">{flag} </span>}
                          {session.eventName}
                        </span>
                        <span className="week-view-type">
                          {SESSION_TYPE_ICONS[session.sessionType]} {SESSION_TYPE_LABELS[language][session.sessionType]}
                        </span>
                        {session.broadcasters.length > 0 && (
                          <span className="week-view-broadcasters">
                            <BroadcasterChips session={session} now={now} language={language} />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
