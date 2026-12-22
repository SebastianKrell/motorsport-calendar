import { DateTime } from 'luxon';
import { useEffect, useMemo, useRef, useState } from 'react';
import { assignLanes, computeEventSpans } from '../calendarLanes';
import { SERIES_COLORS } from '../colors';
import { eventKeyFor, groupSessionsByEvent, isGroupPast, type EventGroup } from '../eventGroups';
import { displayStart, formatWhen } from '../formatSessionTime';
import { localeFor, SERIES_LABELS, UI_TEXT, type Language } from '../i18n';
import { isLive, isToday } from '../sessionStatus';
import type { Session, SeriesId } from '../types';
import { EventGroupCard } from './EventGroupCard';

const WEEKDAY_LABELS: Record<Language, string[]> = {
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};
const MAX_BARS_PER_DAY = 4;

interface MonthKey {
  year: number;
  month: number; // 1-12
}

function monthKeyOf(session: Session, timeZone: string): MonthKey {
  const dt = displayStart(session, timeZone);
  return { year: dt.year, month: dt.month };
}

function sameMonth(a: MonthKey, b: MonthKey): boolean {
  return a.year === b.year && a.month === b.month;
}

function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const dt = DateTime.fromObject({ year: key.year, month: key.month, day: 1 }).plus({ months: delta });
  return { year: dt.year, month: dt.month };
}

export function MonthCalendar({
  sessions,
  language,
  timeZone,
}: {
  sessions: Session[];
  language: Language;
  timeZone: string;
}) {
  const [visibleMonth, setVisibleMonth] = useState<MonthKey | null>(null);
  const initialized = useRef(false);
  // Für die "läuft gerade"-Markierung: alle 30s neu auswerten, damit sie ohne
  // Reload verschwindet, sobald ein Rennen vorbei ist.
  const [now, setNow] = useState(() => DateTime.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(DateTime.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  // Startmonat ergibt sich automatisch aus dem frühesten Termin: sessions.json
  // enthält ohnehin nur anstehende Termine, d.h. ist der aktuelle Monat leer,
  // liegt der früheste Termin schon im nächsten Monat.
  useEffect(() => {
    if (initialized.current || sessions.length === 0) return;
    const earliest = [...sessions].sort((a, b) => a.startUtc.localeCompare(b.startUtc))[0];
    setVisibleMonth(monthKeyOf(earliest, timeZone));
    initialized.current = true;
  }, [sessions, timeZone]);

  const monthSessions = useMemo(() => {
    if (!visibleMonth) return [];
    return sessions
      .filter((s) => sameMonth(monthKeyOf(s, timeZone), visibleMonth))
      .sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  }, [sessions, visibleMonth, timeZone]);

  const monthGroups = useMemo(() => {
    return groupSessionsByEvent(monthSessions).sort((a, b) =>
      a.sessions[0].startUtc.localeCompare(b.sessions[0].startUtc),
    );
  }, [monthSessions]);

  // Rechte Liste nach Kalenderzeilen (Woche 1..n des Monatsrasters) gruppieren,
  // damit sofort sichtbar ist, welche Rennen in welcher Woche liegen.
  const weekGroups = useMemo(() => {
    if (!visibleMonth) return [];
    const leading = DateTime.fromObject({ year: visibleMonth.year, month: visibleMonth.month, day: 1 }).weekday - 1;
    const weeks = new Map<number, EventGroup[]>();
    for (const group of monthGroups) {
      const week = Math.floor((leading + displayStart(group.sessions[0], timeZone).day - 1) / 7);
      const list = weeks.get(week) ?? [];
      list.push(group);
      weeks.set(week, list);
    }
    return [...weeks.entries()].sort(([a], [b]) => a - b);
  }, [monthGroups, visibleMonth, timeZone]);

  const sessionsByDay = useMemo(() => {
    const map = new Map<number, Session[]>();
    for (const session of monthSessions) {
      const day = displayStart(session, timeZone).day;
      const list = map.get(day) ?? [];
      list.push(session);
      map.set(day, list);
    }
    return map;
  }, [monthSessions, timeZone]);

  // Verbindende Wochenend-Balken: jede Veranstaltung (Serie+Event) bekommt
  // eine feste Lane, in der sie über alle ihre Tage hinweg gerendert wird --
  // so wirken z.B. FP/Quali/Rennen eines Wochenendes als ein zusammen-
  // hängender Balken statt als lose Punkte pro Tag.
  const { lanes, spansByKey } = useMemo(() => {
    const occurrences = monthSessions.map((session) => ({
      key: eventKeyFor(session),
      color: SERIES_COLORS[session.series],
      day: displayStart(session, timeZone).day,
    }));
    const spans = computeEventSpans(occurrences);
    const laneMap = assignLanes(spans);
    const spanMap = new Map(spans.map((span) => [span.key, span]));
    return { lanes: laneMap, spansByKey: spanMap };
  }, [monthSessions, timeZone]);

  if (!visibleMonth) {
    return (
      <div className="calendar-layout">
        <div className="calendar-grid-panel skeleton-panel" aria-hidden="true">
          <div className="skeleton skeleton-nav" />
          <div className="skeleton-grid">
            {Array.from({ length: 35 }, (_, i) => (
              <div className="skeleton skeleton-day" key={i} />
            ))}
          </div>
        </div>
        <div className="calendar-entries skeleton-entries" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div className="skeleton skeleton-entry" key={i} />
          ))}
        </div>
        <span className="visually-hidden" role="status">
          {UI_TEXT[language].loading}
        </span>
      </div>
    );
  }

  const monthStart = DateTime.fromObject({ year: visibleMonth.year, month: visibleMonth.month, day: 1 });
  const leadingBlanks = monthStart.weekday - 1;
  const cells: (number | null)[] = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from({ length: monthStart.daysInMonth ?? 30 }, (_, i) => i + 1),
  ];
  const usedSeries = [...new Set(monthSessions.map((s) => s.series))].sort();
  const zonedNow = now.setZone(timeZone);
  const isCurrentMonth = visibleMonth.year === zonedNow.year && visibleMonth.month === zonedNow.month;
  const maxLane = Math.min(MAX_BARS_PER_DAY, Math.max(1, Math.max(0, ...[...lanes.values()]) + 1));

  return (
    <div className="calendar-layout">
      <div className="calendar-grid-panel">
        <div className="calendar-nav">
          <button type="button" aria-label={UI_TEXT[language].previousMonth} onClick={() => setVisibleMonth(shiftMonth(visibleMonth, -1))}>
            ‹
          </button>
          <span className="calendar-month-label-group">
            <span className="calendar-month-label">{monthStart.setLocale(localeFor(language)).toFormat('LLLL yyyy')}</span>
            {!isCurrentMonth && (
              <button
                type="button"
                className="calendar-today-button"
                onClick={() => setVisibleMonth({ year: zonedNow.year, month: zonedNow.month })}
                aria-label={UI_TEXT[language].currentMonth}
                title={UI_TEXT[language].today}
              >
                📅
              </button>
            )}
          </span>
          <button type="button" aria-label={UI_TEXT[language].nextMonth} onClick={() => setVisibleMonth(shiftMonth(visibleMonth, 1))}>
            ›
          </button>
        </div>
        <div className="calendar-weekdays">
          {WEEKDAY_LABELS[language].map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div className="calendar-days">
          {cells.map((day, index) => {
            const daySessions = day !== null ? sessionsByDay.get(day) ?? [] : [];
            const dayEventKeys = [...new Set(daySessions.map((s) => eventKeyFor(s)))];
            const isTodayCell = day !== null && isCurrentMonth && day === zonedNow.day;
            const overflowCount = dayEventKeys.filter((key) => (lanes.get(key) ?? 0) >= MAX_BARS_PER_DAY).length;
            return (
              <div className={`calendar-day${day === null ? ' is-blank' : ''}${isTodayCell ? ' is-today' : ''}`} key={index}>
                {day !== null && (
                  <>
                    <span className="calendar-day-number">{day}</span>
                    <span className="calendar-day-bars" style={{ height: `${maxLane * 6}px` }}>
                      {Array.from({ length: maxLane }, (_, laneIndex) => {
                        const key = dayEventKeys.find((k) => lanes.get(k) === laneIndex);
                        const span = key ? spansByKey.get(key) : undefined;
                        if (!key || !span) return <span className="calendar-bar is-empty" key={laneIndex} />;
                        const isStart = day === span.startDay;
                        const isEnd = day === span.endDay;
                        const color = daySessions.find((s) => eventKeyFor(s) === key)?.series;
                        return (
                          <span
                            className={`calendar-bar${isStart ? ' is-start' : ''}${isEnd ? ' is-end' : ''}`}
                            style={{ background: color ? SERIES_COLORS[color] : undefined }}
                            key={laneIndex}
                          />
                        );
                      })}
                    </span>
                    {overflowCount > 0 && <span className="calendar-dot-more">+{overflowCount}</span>}
                    {daySessions.length > 0 && (
                      <div className="calendar-day-tooltip">
                        {daySessions.map((session, sessionIndex) => (
                          <div className="calendar-day-tooltip-item" key={sessionIndex}>
                            <span className="calendar-day-tooltip-when">
                              {isLive(session, now) && <span className="calendar-chip-live-dot" />}
                              {formatWhen(session, timeZone, language)}
                            </span>
                            <span className="calendar-day-tooltip-title">
                              {SERIES_LABELS[language][session.series]} — {session.eventName}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
        {usedSeries.length > 0 && (
          <div className="calendar-legend">
            {usedSeries.map((series: SeriesId) => (
              <span key={series}>
                <span className="calendar-dot" style={{ background: SERIES_COLORS[series] }} /> {SERIES_LABELS[language][series]}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="calendar-entries">
        {monthGroups.length === 0 ? (
          <p className="calendar-entries-empty">{UI_TEXT[language].noEvents}</p>
        ) : (
          weekGroups.map(([week, groups]) => {
            const daysInMonth = monthStart.daysInMonth ?? 30;
            const firstDay = Math.max(1, week * 7 - leadingBlanks + 1);
            const lastDay = Math.min(daysInMonth, week * 7 - leadingBlanks + 7);
            const rangeFormat = language === 'de' ? 'dd.LL.' : 'dd LLL';
            const range = `${monthStart.set({ day: firstDay }).setLocale(localeFor(language)).toFormat(rangeFormat)} – ${monthStart
              .set({ day: lastDay })
              .setLocale(localeFor(language))
              .toFormat(rangeFormat)}`;
            const isCurrentWeek = isCurrentMonth && zonedNow.day >= firstDay && zonedNow.day <= lastDay;
            return (
              <section className={`calendar-week${isCurrentWeek ? ' is-current-week' : ''}`} key={week}>
                <h3 className="calendar-week-heading">
                  <span className="calendar-week-label">
                    {UI_TEXT[language].week} {week + 1}
                  </span>
                  <span className="calendar-week-range">{range}</span>
                </h3>
                {groups.map((group) => (
                  <EventGroupCard
                    key={group.key}
                    group={group}
                    now={now}
                    language={language}
                    timeZone={timeZone}
                    defaultExpanded={!isGroupPast(group, now) && group.sessions.some((s) => isToday(s, now, timeZone))}
                  />
                ))}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
