import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');

export const BROADCASTERS_PATH = resolve(repoRoot, 'broadcasters.yaml');
export const FRONTEND_DATA_DIR = resolve(repoRoot, 'packages/frontend/public/data');
export const OUTPUT_PATH = resolve(FRONTEND_DATA_DIR, 'sessions.json');
// Nur für den Workflow (nicht ausgeliefert, nicht eingecheckt, s. .gitignore).
export const REPORT_PATH = resolve(repoRoot, 'collect-report.json');
export const HEALTH_MARKDOWN_PATH = resolve(repoRoot, 'health.md');
