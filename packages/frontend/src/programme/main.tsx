import { createRoot } from 'react-dom/client';
import type { SessionsFile } from '../types';
import { Programme } from './Programme';
import { editionFromUrl } from './schedule';
import '../flagFont';
import '../registerServiceWorker';
import './programme.css';

const root = createRoot(document.getElementById('root')!);
fetch('./data/sessions.json')
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json() as Promise<SessionsFile>;
  })
  .then((data) => root.render(<Programme data={data} pinned={editionFromUrl(new URLSearchParams(window.location.search))} />))
  .catch((error: Error) => root.render(<p role="alert">Rennprogramm nicht verfügbar: {error.message} <a href="./">Zur aktuellen Ausgabe</a></p>));
