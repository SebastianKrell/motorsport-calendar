import { describe, expect, it } from 'vitest';
import { cleanEventName } from './ics.js';

describe('cleanEventName', () => {
  it('entfernt den Serienpräfix', () => {
    expect(cleanEventName('Formula E | Miami ePrix')).toBe('Miami ePrix');
  });

  it('fasst Race 1 / Race 2 eines Wochenendes unter einem Namen zusammen', () => {
    expect(cleanEventName('Formula E | Berlin ePrix | Race 1')).toBe('Berlin ePrix');
    expect(cleanEventName('Formula E | Dutch ePrix | Race 1 (Night Race)')).toBe('Dutch ePrix');
  });

  it('lässt andere Zusätze stehen', () => {
    expect(cleanEventName('ALMS | 4 Hours of Dubai | Rookie Test')).toBe('4 Hours of Dubai | Rookie Test');
  });
});
