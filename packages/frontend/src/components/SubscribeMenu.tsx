import { useEffect, useRef, useState } from 'react';
import { SERIES_LABELS, UI_TEXT, type Language } from '../i18n';
import { ALL_SERIES_FEED, feedFileName, ICS_FEED_DIR, REMINDER_MINUTES } from '../icsFeeds';
import type { SeriesId } from '../types';

function feedUrls(series: SeriesId | typeof ALL_SERIES_FEED, withReminder: boolean): { https: string; webcal: string } {
  const https = new URL(
    `${import.meta.env.BASE_URL}${ICS_FEED_DIR}/${feedFileName(series, withReminder)}`,
    window.location.origin,
  ).href;
  return { https, webcal: https.replace(/^https?:/, 'webcal:') };
}

// Abonnierbare Kalender pro Serie (statisch beim Build erzeugt, s.
// vite.config.ts). "Abonnieren" öffnet per webcal:// die Kalender-App,
// "Link kopieren" ist für Google Kalender ("Per URL hinzufügen").
export function SubscribeMenu({
  series,
  favorites,
  language,
}: {
  series: SeriesId[];
  favorites: Set<SeriesId>;
  language: Language;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [withReminder, setWithReminder] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const text = UI_TEXT[language];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const ordered = [...series].sort(
    (a, b) =>
      Number(favorites.has(b)) - Number(favorites.has(a)) ||
      SERIES_LABELS[language][a].localeCompare(SERIES_LABELS[language][b]),
  );

  async function copy(key: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(key);
      setTimeout(() => setCopied((current) => (current === key ? null : current)), 2000);
    } catch {
      window.prompt(text.copyLink, url);
    }
  }

  function row(key: SeriesId | typeof ALL_SERIES_FEED, label: string) {
    const urls = feedUrls(key, withReminder);
    return (
      <div className="subscribe-row" key={key}>
        <span className="subscribe-row-label">
          {key !== ALL_SERIES_FEED && favorites.has(key) ? '★ ' : ''}
          {label}
        </span>
        <a className="subscribe-row-action" href={urls.webcal}>
          {text.subscribe}
        </a>
        <button type="button" className="subscribe-row-action" onClick={() => copy(key, urls.https)}>
          {copied === key ? text.copied : text.copyLink}
        </button>
      </div>
    );
  }

  return (
    <div className="dropdown subscribe-menu" ref={ref}>
      <button
        type="button"
        className={`dropdown-toggle${open ? ' is-open' : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="dropdown-toggle-label">🗓️ {text.subscribeCalendar}</span>
        <span className="dropdown-caret" aria-hidden="true" />
      </button>
      {open && (
        <div className="dropdown-panel subscribe-panel">
          <p className="subscribe-intro">{text.subscribeIntro}</p>
          <label className="subscribe-reminder">
            <input type="checkbox" checked={withReminder} onChange={(event) => setWithReminder(event.target.checked)} />
            {text.subscribeReminder.replace('{minutes}', String(REMINDER_MINUTES))}
          </label>
          {row(ALL_SERIES_FEED, text.allSeries)}
          {ordered.map((s) => row(s, SERIES_LABELS[language][s]))}
        </div>
      )}
    </div>
  );
}
