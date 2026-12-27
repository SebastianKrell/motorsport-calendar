import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill';
import flagFontUrl from 'country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2?url';

// Use the self-hosted font only when the browser lacks country flag glyphs.
polyfillCountryFlagEmojis('Twemoji Country Flags', flagFontUrl);
