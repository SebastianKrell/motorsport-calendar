import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { buildIcsFeeds, ICS_FEED_DIR } from './src/icsFeeds';
import type { SessionsFile } from './src/types';

const SESSIONS_PATH = fileURLToPath(new URL('./public/data/sessions.json', import.meta.url));

function loadFeeds(): Map<string, string> {
  const data = JSON.parse(readFileSync(SESSIONS_PATH, 'utf-8')) as SessionsFile;
  return buildIcsFeeds(data.sessions);
}

// Abonnierbare Kalender-Feeds (data/ics/<serie>.ics) aus sessions.json: beim
// Build als statische Dateien ausgeben, im Dev-Server on the fly ausliefern.
function icsFeedsPlugin(): Plugin {
  return {
    name: 'ics-feeds',
    generateBundle() {
      for (const [fileName, content] of loadFeeds()) {
        this.emitFile({ type: 'asset', fileName: `${ICS_FEED_DIR}/${fileName}`, source: content });
      }
    },
    configureServer(server) {
      server.middlewares.use(`/${ICS_FEED_DIR}/`, (req, res, next) => {
        const fileName = decodeURIComponent((req.url ?? '').replace(/^\//, '').split('?')[0]);
        const content = loadFeeds().get(fileName);
        if (!content) return next();
        res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
        res.end(content);
      });
    },
  };
}

// GitHub Pages liefert Projekt-Seiten unter /<repo-name>/ aus.
// isPreview mitprüfen: `vite preview` hat command 'serve', muss aber wie der
// Produktions-Build unter /motorsport-calendar/ ausgeliefert werden, sonst
// zeigen HTML und Static-Server auf unterschiedliche Pfade.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/motorsport-calendar/' : '/',
  build: { manifest: 'build-manifest.json', rolldownOptions: { input: ['index.html', 'programm.html', 'kalender.html'] } },
  plugins: [react(), icsFeedsPlugin()],
}));
