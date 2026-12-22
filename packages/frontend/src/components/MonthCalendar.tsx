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
// Ab dieser Breite stehen Raster und Liste nebeneinander (s. index.css).
const SIDE_BY_SIDE_QUERY = '(min-width: 641px)';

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

// Ende einer über Mitternacht laufenden Session (24h-Rennen) im selben Monat,
// damit der Balken im Raster bis zum Zieltag reicht.
function multiDayEnd(session: Session, timeZone: string): DateTime | null {
  if (session.confidence !== 'exact' || !session.endUtc) return null;
  const start = displayStart(session, timeZone);
  const end = DateTime.fromISO(session.endUtc, { zone: 'utc' }).setZone(timeZone);
  if (!end.isValid || end.hasSame(start, 'day') || end <= start) return null;
  return end;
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
  const [visibleMonth, setVisibleMonthState] = useState<MonthKey | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [hoveredWeek, setHoveredWeek] = useState<number | null>(null);
  const [showPastWeeks, setShowPastWeeks] = useState(false);
  const weekRefs = useRef(new Map<number, HTMLElement>());
  const initialized = useRef(false);
  // Für die "läuft gerade"-Markierung: alle 30s neu auswerten, damit sie ohne
  // Reload verschwindet, sobald ein Rennen vorbei ist.
  const [now, setNow] = useState(() => DateTime.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(DateTime.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  function setVisibleMonth(month: MonthKey) {
    setVisibleMonthState(month);
    setSelectedDay(null);
    setHoveredWeek(null);
    setShowPastWeeks(false);
  }

  // Startmonat ergibt sich automatisch aus dem frühesten Termin: sessions.json
  // enthält ohnehin nur anstehende Termine, d.h. ist der aktuelle Monat leer,
  // liegt der früheste Termin schon im nächsten Monat.
  useEffect(() => {
    if (initialized.current || sessions.length === 0) return;
    const earliest = [...sessions].sort((a, b) => a.startUtc.localeCompare(b.startUtc))[0];
    setVisibleMonthState(monthKeyOf(earliest, timeZone));
    initialized.current = true;
  }, [sessions, timeZone]);

  const leadingBlanks = visibleMonth
    ? DateTime.fromObject({ year: visibleMonth.year, month: visibleMonth.month, day: 1 }).weekday - 1
    : 0;
  const weekOfDay = (day: number) => Math.floor((leadingBlanks + day - 1) / 7);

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
    const weeks = new Map<number, EventGroup[]>();
    for (const group of monthGroups) {
      const week = Math.floor((leadingBlanks + displayStart(group.sessions[0], timeZone).day - 1) / 7);
      const list = weeks.get(week) ?? [];
      list.push(group);
      weeks.set(week, list);
    }
    return [...weeks.entries()]
      .sort(([a], [b]) => a - b)
      .map(([week, groups]) => ({ week, groups, past: groups.every((group) => isGroupPast(group, now)) }));
  }, [monthGroups, leadingBlanks, timeZone, now]);

  // Sessions pro Tag (Start- und bei 24h-Rennen auch Zieltag) für Tooltip,
  // Tagesauswahl und Markierung der passenden Karten in der Liste.
  const sessionsByDay = useMemo(() => {
    const map = new Map<number, Session[]>();
    const add = (day: number, session: Session) => {
      const list = map.get(day) ?? [];
      if (!list.includes(session)) list.push(session);
      map.set(day, list);
    };
    for (const session of monthSessions) {
      add(displayStart(session, timeZone).day, session);
      const end = multiDayEnd(session, timeZone);
      if (end && visibleMonth && end.year === visibleMonth.year && end.month === visibleMonth.month) add(end.day, session);
    }
    return map;
  }, [monthSessions, timeZone, visibleMonth]);

  // Verbindende Wochenend-Balken: jede Veranstaltung (Serie+Event) bekommt
  // eine feste Lane, in der sie über alle ihre Tage hinweg gerendert wird --
  // so wirken z.B. FP/Quali/Rennen eines Wochenendes als ein zusammen-
  // hängender Balken statt als lose Punkte pro Tag.
  const { lanes, spans } = useMemo(() => {
    const occurrences = [...sessionsByDay.entries()].flatMap(([day, daySessions]) =>
      daySessions.map((session) => ({ key: eventKeyFor(session), color: SERIES_COLORS[session.series], day })),
    );
    const eventSpans = computeEventSpans(occurrences);
    return { lanes: assignLanes(eventSpans), spans: eventSpans };
  }, [sessionsByDay]);

  // Nächster Monat mit Terminen, falls der sichtbare leer ist.
  const nextMonthWithEvents = useMemo(() => {
    if (!visibleMonth || monthSessions.length > 0) return null;
    const after = sessions
      .map((session) => monthKeyOf(session, timeZone))
      .filter((key) => key.year > visibleMonth.year || (key.year === visibleMonth.year && key.month > visibleMonth.month))
      .sort((a, b) => a.year - b.year || a.month - b.month);
    return after[0] ?? null;
  }, [sessions, visibleMonth, monthSessions.length, timeZone]);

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

  const text = UI_TEXT[language];
  const monthStart = DateTime.fromObject({ year: visibleMonth.year, month: visibleMonth.month, day: 1 });
  const daysInMonth = monthStart.daysInMonth ?? 30;
  const cells: (number | null)[] = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const usedSeries = [...new Set(monthSessions.map((s) => s.series))].sort();
  const zonedNow = now.setZone(timeZone);
  const isCurrentMonth = visibleMonth.year === zonedNow.year && visibleMonth.month === zonedNow.month;
  const maxLane = Math.min(MAX_BARS_PER_DAY, Math.max(1, Math.max(0, ...[...lanes.values()]) + 1));
  const selectedWeek = selectedDay !== null ? weekOfDay(selectedDay) : null;
  const selectedKeys = new Set((selectedDay !== null ? sessionsByDay.get(selectedDay) ?? [] : []).map((s) => eventKeyFor(s)));
  const pastWeekCount = weekGroups.filter((w) => w.past).length;
  const collapsePast = !showPastWeeks && pastWeekCount > 0 && pastWeekCount < weekGroups.length;
  const rangeFormat = language === 'de' ? 'dd.LL.' : 'dd LLL';
  const dayLabel = (day: number) => monthStart.set({ day }).setLocale(localeFor(language)).toFormat(language === 'de' ? 'cccc, d. LLLL' : 'cccc d LLLL');

  function selectDay(day: number) {
    const next = selectedDay === day ? null : day;
    setSelectedDay(next);
    if (next === null) return;
    const week = weekOfDay(next);
    if (weekGroups.some((w) => w.week === week && w.past)) setShowPastWeeks(true);

    // Nebeneinander-Layout: Liste zur Woche scrollen. Auf schmalen Screens
    // genügt das Tages-Popover, sonst springt die Seite vom Raster weg.
    if (window.matchMedia(SIDE_BY_SIDE_QUERY).matches) {
      requestAnimationFrame(() => weekRefs.current.get(week)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    }
  }

  return (
    <div className="calendar-layout">
      <div className="calendar-grid-panel">
        <div className="calendar-nav">
          <button type="button" aria-label={text.previousMonth} onClick={() => setVisibleMonth(shiftMonth(visibleMonth, -1))}>
            ‹
          </button>
          <span className="calendar-month-label-group">
            <span className="calendar-month-label" aria-live="polite">
              {monthStart.setLocale(localeFor(language)).toFormat('LLLL yyyy')}
            </span>
            {!isCurrentMonth && (
              <button
                type="button"
                className="calendar-today-button"
                onClick={() => setVisibleMonth({ year: zonedNow.year, month: zonedNow.month })}
                aria-label={text.currentMonth}
                title={text.today}
              >
                📅
              </button>
            )}
          </span>
          <button type="button" aria-label={text.nextMonth} onClick={() => setVisibleMonth(shiftMonth(visibleMonth, 1))}>
            ›
          </button>
        </div>
        <div className="calendar-weekdays" aria-hidden="true">
          {WEEKDAY_LABELS[language].map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div className="calendar-days" onMouseLeave={() => setHoveredWeek(null)}>
          {cells.map((day, index) => {
            const daySessions = day !== null ? sessionsByDay.get(day) ?? [] : [];
            const dayKeys = day !== null ? spans.filter((span) => span.startDay <= day && day <= span.endDay).map((span) => span.key) : [];
            const isTodayCell = day !== null && isCurrentMonth && day === zonedNow.day;
            const overflowCount = dayKeys.filter((key) => (lanes.get(key) ?? 0) >= MAX_BARS_PER_DAY).length;
            const week = Math.floor(index / 7);
            const interactive = day !== null && daySessions.length > 0;
            const classes = [
              'calendar-day',
              day === null && 'is-blank',
              isTodayCell && 'is-today',
              interactive && 'is-interactive',
              day !== null && day === selectedDay && 'is-selected',
              (week === hoveredWeek || week === selectedWeek) && day !== null && 'is-week-highlight',
            ].filter(Boolean).join(' ');
            return (
              <div
                className={classes}
                key={index}
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-pressed={interactive ? day === selectedDay : undefined}
                aria-label={interactive && day !== null ? `${dayLabel(day)}: ${text.eventsCount.replace('{n}', String(daySessions.length))}` : undefined}
                onClick={interactive && day !== null ? () => selectDay(day) : undefined}
                onKeyDown={
                  interactive && day !== null
                    ? (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          selectDay(day);
                        }
                        else if (event.key === 'Escape') setSelectedDay(null);
                      }
                    : undefined
                }
              >
                {day !== null && (
                  <>
                    <span className="calendar-day-number">{day}</span>
                    <span className="calendar-day-bars" style={{ height: `${maxLane * 6}px` }} aria-hidden="true">
                      {Array.from({ length: maxLane }, (_, laneIndex) => {
                        const key = dayKeys.find((k) => lanes.get(k) === laneIndex);
                        const span = key ? spans.find((s) => s.key === key) : undefined;
                        if (!key || !span) return <span className="calendar-bar is-empty" key={laneIndex} />;
                        return (
                          <span
                            className={`calendar-bar${day === span.startDay ? ' is-start' : ''}${day === span.endDay ? ' is-end' : ''}`}
                            style={{ background: span.color }}
                            key={laneIndex}
                          />
                        );
                      })}
                    </span>
                    {overflowCount > 0 && <span className="calendar-dot-more">+{overflowCount}</span>}
                    {daySessions.length > 0 && (
                      <div className="calendar-day-tooltip" aria-hidden="true">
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
        {weekGroups.length === 0 ? (
          <div className="calendar-entries-empty">
            <p>{text.noEvents}</p>
            {nextMonthWithEvents && (
              <button type="button" className="calendar-next-month-button" onClick={() => setVisibleMonth(nextMonthWithEvents)}>
                {text.nextEventsIn}:{' '}
                {DateTime.fromObject({ year: nextMonthWithEvents.year, month: nextMonthWithEvents.month, day: 1 })
                  .setLocale(localeFor(language))
                  .toFormat('LLLL yyyy')}{' '}
                →
              </button>
            )}
          </div>
        ) : (
          <>
            {pastWeekCount > 0 && pastWeekCount < weekGroups.length && (
              <button
                type="button"
                className="calendar-past-weeks-button"
                aria-expanded={showPastWeeks}
                onClick={() => setShowPastWeeks((value) => !value)}
              >
                {showPastWeeks ? text.hidePastWeeks : text.pastWeeks.replace('{n}', String(pastWeekCount))}
              </button>
            )}
            {weekGroups.map(({ week, groups, past }) => {
              if (past && collapsePast) return null;
              const firstDay = Math.max(1, week * 7 - leadingBlanks + 1);
              const lastDay = Math.min(daysInMonth, week * 7 - leadingBlanks + 7);
              const format = (day: number) => monthStart.set({ day }).setLocale(localeFor(language)).toFormat(rangeFormat);
              const isCurrentWeek = isCurrentMonth && zonedNow.day >= firstDay && zonedNow.day <= lastDay;
              const classes = [
                'calendar-week',
                isCurrentWeek && 'is-current-week',
                (week === hoveredWeek || week === selectedWeek) && 'is-active',
              ].filter(Boolean).join(' ');
              return (
                <section
                  className={classes}
                  key={week}
                  ref={(element) => {
                    if (element) weekRefs.current.set(week, element);
                    else weekRefs.current.delete(week);
                  }}
                  onMouseEnter={() => setHoveredWeek(week)}
                  onMouseLeave={() => setHoveredWeek(null)}
                >
                  <h3 className="calendar-week-heading">
                    <span className="calendar-week-label">
                      {text.week} {week + 1}
                    </span>
                    <span className="calendar-week-range">
                      {format(firstDay)} – {format(lastDay)}
                    </span>
                    {isCurrentWeek && <span className="calendar-week-now">{text.thisWeek}</span>}
                  </h3>
                  {groups.map((group) => (
                    <EventGroupCard
                      key={group.key}
                      group={group}
                      now={now}
                      language={language}
                      timeZone={timeZone}
                      highlighted={selectedKeys.has(group.key)}
                      defaultExpanded={!isGroupPast(group, now) && group.sessions.some((s) => isToday(s, now, timeZone))}
                    />
                  ))}
                </section>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
