import { DateTime } from 'luxon';
import { useEffect, useMemo, useState } from 'react';
import { AgendaView } from './components/AgendaView';
import { MonthCalendar } from './components/MonthCalendar';
import { MultiSelectDropdown } from './components/MultiSelectDropdown';
import { SiteHeader } from './components/SiteHeader';
import { SourceAttribution } from './components/SourceAttribution';
import { SubscribeMenu } from './components/SubscribeMenu';
import { WeekendSpotlight } from './components/WeekendSpotlight';
import { WeekView } from './components/WeekView';
import { hasFreeBroadcaster } from './broadcasterInfo';
import { loadFavoriteSeries, saveFavoriteSeries } from './favorites';
import { localeFor, SERIES_LABELS, SESSION_TYPE_LABELS, UI_TEXT, type Language } from './i18n';
import { matchesSearch } from './search';
import { DEFAULT_TIME_ZONE, isSupportedTimeZone } from './timeZones';
import type { Session, SessionsFile, SessionType, SeriesId } from './types';
import { buildUrlSearch, parseUrlFilters, type ViewMode } from './urlState';

const SESSION_TYPE_ORDER: SessionType[] = ['fp', 'sprint_quali', 'quali', 'sprint', 'race', 'event'];
const TIME_ZONE_STORAGE_KEY = 'timeZone-v2';
const VIEW_MODE_STORAGE_KEY = 'viewMode-v1';
// Standardmäßig nur Rennen anzeigen -- Trainings/Qualifyings sind für die
// Sender-Frage meist irrelevant und würden die Tabelle unnötig aufblähen.
const DEFAULT_SESSION_TYPES: SessionType[] = ['race', 'event'];

type Theme = 'light' | 'dark';

// index.html setzt data-theme schon vor dem React-Mount (verhindert Flackern
// beim Laden) -- hier nur den bereits gesetzten Wert übernehmen.
function getInitialTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function getInitialLanguage(): Language {
  return localStorage.getItem('language') === 'en' ? 'en' : 'de';
}

function getInitialTimeZone(): string {
  const stored = localStorage.getItem(TIME_ZONE_STORAGE_KEY);
  return isSupportedTimeZone(stored) ? stored : DEFAULT_TIME_ZONE;
}

// Beim Laden einmal aus der URL gelesen (geteilte Links), danach hält App die
// URL per replaceState synchron (s. Effekt unten).
const INITIAL_URL_FILTERS = parseUrlFilters(window.location.search);

function getInitialViewMode(): ViewMode {
  if (INITIAL_URL_FILTERS.view) return INITIAL_URL_FILTERS.view;
  const stored = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
  return stored === 'agenda' || stored === 'week' ? stored : 'calendar';
}

function formatGeneratedAt(value: string | null, timeZone: string, language: Language): string | null {
  if (!value) return null;
  const timestamp = DateTime.fromISO(value, { zone: 'utc' }).setZone(timeZone).setLocale(localeFor(language));
  if (!timestamp.isValid) return null;
  return language === 'de'
    ? timestamp.toFormat("dd.LL.yyyy, HH:mm 'Uhr'")
    : timestamp.toFormat('dd/LL/yyyy, HH:mm');
}

export function App() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSeries, setSelectedSeries] = useState<Set<SeriesId>>(new Set());
  const [selectedSessionTypes, setSelectedSessionTypes] = useState<Set<SessionType>>(
    () => new Set(INITIAL_URL_FILTERS.sessionTypes ?? DEFAULT_SESSION_TYPES),
  );
  const [freeOnly, setFreeOnly] = useState(INITIAL_URL_FILTERS.freeOnly);
  const [loaded, setLoaded] = useState(false);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [language, setLanguage] = useState<Language>(getInitialLanguage);
  const [timeZone, setTimeZone] = useState<string>(getInitialTimeZone);
  const [viewMode, setViewMode] = useState<ViewMode>(getInitialViewMode);
  const [favoriteSeries, setFavoriteSeries] = useState<Set<SeriesId>>(loadFavoriteSeries);
  const [query, setQuery] = useState(INITIAL_URL_FILTERS.query);
  const [online, setOnline] = useState(() => navigator.onLine);
  const text = UI_TEXT[language];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem('language', language);
    document.title = language === 'de' ? 'Motorsport-Kalender' : 'Motorsport Calendar';
    const description = language === 'de'
      ? 'Motorsport-Termine und Übertragungen mit frei wählbarer Zeitzone.'
      : 'Motorsport events and broadcasts with a selectable time zone.';
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute(
      'content',
      language === 'de' ? 'Motorsport-Kalender' : 'Motorsport Calendar',
    );
    document.querySelector('meta[property="og:locale"]')?.setAttribute(
      'content',
      language === 'de' ? 'de_DE' : 'en_GB',
    );
  }, [language]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(TIME_ZONE_STORAGE_KEY, timeZone);
  }, [timeZone]);

  useEffect(() => {
    localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
  }, [viewMode]);

  useEffect(() => {
    saveFavoriteSeries(favoriteSeries);
  }, [favoriteSeries]);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/sessions.json`, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SessionsFile>;
      })
      .then((data) => {
        setSessions(data.sessions);
        setGeneratedAt(data.generatedAt);
        // Alle Serien starten aktiviert (außer ein geteilter Link schränkt
        // sie ein) -- erst nach dem Laden bekannt, da die Serienliste aus den
        // tatsächlich vorhandenen Sessions kommt.
        const available = new Set(data.sessions.map((s) => s.series));
        const fromUrl = INITIAL_URL_FILTERS.series?.filter((s) => available.has(s));
        setSelectedSeries(fromUrl && fromUrl.length > 0 ? new Set(fromUrl) : available);
        setLoaded(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  const availableSeries = useMemo(() => [...new Set(sessions.map((s) => s.series))].sort(), [sessions]);
  const formattedGeneratedAt = useMemo(
    () => formatGeneratedAt(generatedAt, timeZone, language),
    [generatedAt, timeZone, language],
  );

  const availableSessionTypes = useMemo(
    () => SESSION_TYPE_ORDER.filter((type) => sessions.some((s) => s.sessionType === type)),
    [sessions],
  );

  const filtered = useMemo(
    () =>
      sessions.filter(
        (s) =>
          selectedSeries.has(s.series) &&
          selectedSessionTypes.has(s.sessionType) &&
          (!freeOnly || hasFreeBroadcaster(s)) &&
          matchesSearch(s, query),
      ),
    [sessions, selectedSeries, selectedSessionTypes, freeOnly, query],
  );

  useEffect(() => {
    if (!loaded) return;
    const search = buildUrlSearch(
      { series: selectedSeries, sessionTypes: selectedSessionTypes, view: viewMode, freeOnly, query },
      { allSeries: availableSeries, sessionTypes: DEFAULT_SESSION_TYPES },
    );
    if (search !== window.location.search) {
      window.history.replaceState(null, '', `${window.location.pathname}${search}${window.location.hash}`);
    }
  }, [loaded, selectedSeries, selectedSessionTypes, viewMode, freeOnly, query, availableSeries]);

  const hiddenSessionTypes = availableSessionTypes.filter((type) => !selectedSessionTypes.has(type));

  function toggleSeries(series: SeriesId) {
    setSelectedSeries((prev) => {
      const next = new Set(prev);
      if (next.has(series)) next.delete(series);
      else next.add(series);
      return next;
    });
  }

  function toggleSessionType(type: SessionType) {
    setSelectedSessionTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  function toggleFavoriteSeries(series: SeriesId) {
    setFavoriteSeries((prev) => {
      const next = new Set(prev);
      if (next.has(series)) next.delete(series);
      else next.add(series);
      return next;
    });
  }

  return (
    <>
      <SiteHeader
        theme={theme}
        onSelectTheme={setTheme}
        language={language}
        onSelectLanguage={setLanguage}
        timeZone={timeZone}
        onSelectTimeZone={setTimeZone}
      />
      <main>
        {error && <p role="alert">{text.loadError}: {error}</p>}
        {!online && (
          <p className="offline-notice" role="status">
            {text.offline}
            {formattedGeneratedAt && ` (${text.dataAsOf}: ${formattedGeneratedAt})`}
          </p>
        )}
        <div className="filters">
          <div className="search-field">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={text.searchPlaceholder}
              aria-label={text.search}
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label={text.clearSearch} title={text.clearSearch}>
                ×
              </button>
            )}
          </div>
          <MultiSelectDropdown
            label={text.series}
            options={availableSeries}
            labels={SERIES_LABELS[language]}
            selected={selectedSeries}
            onToggle={toggleSeries}
            onSelectAll={() => setSelectedSeries(new Set(availableSeries))}
            onSelectNone={() => setSelectedSeries(new Set())}
            allLabel={text.all}
            noneLabel={text.none}
            favorites={favoriteSeries}
            onToggleFavorite={toggleFavoriteSeries}
            favoriteLabels={{ add: text.addFavorite, remove: text.removeFavorite }}
          />
          <MultiSelectDropdown
            label={text.session}
            options={availableSessionTypes}
            labels={SESSION_TYPE_LABELS[language]}
            selected={selectedSessionTypes}
            onToggle={toggleSessionType}
            onSelectAll={() => setSelectedSessionTypes(new Set(availableSessionTypes))}
            onSelectNone={() => setSelectedSessionTypes(new Set())}
            allLabel={text.all}
            noneLabel={text.none}
          />
          {favoriteSeries.size > 0 && (
            <button
              type="button"
              className={`favorites-filter-button${
                favoriteSeries.size > 0 && [...favoriteSeries].every((s) => selectedSeries.has(s)) && selectedSeries.size === favoriteSeries.size
                  ? ' is-active'
                  : ''
              }`}
              onClick={() => setSelectedSeries(new Set(favoriteSeries))}
            >
              ★ {text.favoritesOnly}
            </button>
          )}
          <button
            type="button"
            className={`favorites-filter-button${freeOnly ? ' is-active' : ''}`}
            aria-pressed={freeOnly}
            title={text.freeOnlyHint}
            onClick={() => setFreeOnly((value) => !value)}
          >
            🆓 {text.freeOnly}
          </button>
          <SubscribeMenu series={availableSeries} favorites={favoriteSeries} language={language} />
          <div className="theme-toggle view-mode-toggle" aria-label={text.viewMode}>
            <button type="button" className={viewMode === 'calendar' ? 'is-active' : ''} onClick={() => setViewMode('calendar')}>
              {text.viewCalendar}
            </button>
            <button type="button" className={viewMode === 'week' ? 'is-active' : ''} onClick={() => setViewMode('week')}>
              {text.week}
            </button>
            <button type="button" className={viewMode === 'agenda' ? 'is-active' : ''} onClick={() => setViewMode('agenda')}>
              {text.viewAgenda}
            </button>
          </div>
        </div>
        {loaded && hiddenSessionTypes.length > 0 && (
          <p className="filter-hint">
            {text.hiddenSessionTypes}: {hiddenSessionTypes.map((type) => SESSION_TYPE_LABELS[language][type]).join(', ')} ·{' '}
            <button type="button" onClick={() => setSelectedSessionTypes(new Set(availableSessionTypes))}>
              {text.showAllSessions}
            </button>
          </p>
        )}
        <WeekendSpotlight sessions={filtered} language={language} timeZone={timeZone} />
        {viewMode === 'calendar' && <MonthCalendar sessions={filtered} language={language} timeZone={timeZone} />}
        {viewMode === 'week' && <WeekView sessions={filtered} language={language} timeZone={timeZone} />}
        {viewMode === 'agenda' && <AgendaView sessions={filtered} language={language} timeZone={timeZone} />}
        <footer>
          {formattedGeneratedAt && <p>{text.dataAsOf}: {formattedGeneratedAt}</p>}
          <SourceAttribution language={language} />
          <p>
            <a href={`${import.meta.env.BASE_URL}impressum/`}>{text.imprint}</a> ·{' '}
            <a href={`${import.meta.env.BASE_URL}datenschutz/`}>{text.privacy}</a>
          </p>
        </footer>
      </main>
    </>
  );
}
