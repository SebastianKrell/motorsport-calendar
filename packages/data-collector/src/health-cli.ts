// Wertet den Collect-Report aus (s. health.ts) -- aufgerufen im
// GitHub-Workflow nach `npm run collect`. Schreibt die Markdown-Übersicht
// nach health.md und in die Job-Zusammenfassung und setzt den Step-Output
// has_problems, an dem der Workflow das Sammel-Issue öffnet/schließt.
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { REPORT_PATH, HEALTH_MARKDOWN_PATH } from './paths.js';
import { summarizeHealth, type CollectReport } from './health.js';

const report = JSON.parse(await readFile(REPORT_PATH, 'utf-8')) as CollectReport;
const { hasProblems, markdown } = summarizeHealth(report);

await writeFile(HEALTH_MARKDOWN_PATH, markdown, 'utf-8');
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `has_problems=${hasProblems}\n`);

console.log(markdown);
if (hasProblems) console.log('::warning::Mindestens eine Datenquelle liefert keine Daten, s. Job-Zusammenfassung');
