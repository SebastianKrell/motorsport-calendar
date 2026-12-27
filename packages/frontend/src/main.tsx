import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill';
import flagFontUrl from 'country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2?url';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './registerServiceWorker';
import './index.css';

// Windows/Chromium kann Flaggen-Emojis nicht darstellen (zeigt "DE" statt Flagge).
// Font wird nur dort geladen und selbst gehostet -- kein Abruf von einem CDN.
polyfillCountryFlagEmojis('Twemoji Country Flags', flagFontUrl);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
