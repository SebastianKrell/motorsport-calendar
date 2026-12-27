import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const redirect = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function visit(path) {
  const location = new URL(path, 'https://example.org/motorsport-calendar/');
  let destination = location.href;
  location.replace = (target) => { destination = new URL(target, location).href; };
  runInNewContext(redirect, { URLSearchParams, location });
  return destination.slice(location.origin.length);
}

it.each(['', '?weekend=2027-06-18&day=so', '?utm_source=bookmark#programm'])(
  'keeps newspaper URLs on the homepage: %s', (suffix) => {
    expect(visit(`./${suffix}`)).toBe(`/motorsport-calendar/${suffix}`);
  },
);

it.each(['?view=calendar', '?series=f1,fe', '?types=', '?free=1', '?q=Jerez', '?view=agenda&series=fe&q=Mexico+City#termine'])(
  'moves legacy calendar state intact to the calendar page: %s', (suffix) => {
    for (const path of ['./', './index.html']) {
      expect(visit(`${path}${suffix}`)).toBe(`/motorsport-calendar/kalender.html${suffix}`);
    }
  },
);
