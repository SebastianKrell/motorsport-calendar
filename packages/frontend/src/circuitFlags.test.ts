import { describe, expect, it } from 'vitest';
import { getCircuitCountry, getCircuitFlag } from './circuitFlags';

describe('getCircuitFlag', () => {
  it('matches known circuits case-insensitively', () => {
    expect(getCircuitFlag('Nürburgring Nordschleife')).toBe('🇩🇪');
    expect(getCircuitFlag('daytona international speedway')).toBe('🇺🇸');
    expect(getCircuitFlag('Circuit de Spa-Francorchamps')).toBe('🇧🇪');
  });

  it('returns null for unknown circuits instead of guessing', () => {
    expect(getCircuitFlag('Some Brand New Street Circuit')).toBeNull();
  });

  it('pairs the host flag with the German country name, without guessing from similar text', () => {
    expect(getCircuitCountry('Michelin 24H KYALAMI')).toEqual({ flag: '🇿🇦', name: 'Südafrika' });
    expect(getCircuitCountry('Autodromo Enzo e Dino Ferrari')).toEqual({ flag: '🇮🇹', name: 'Italien' });
    expect(getCircuitCountry('New Spanish Street Circuit')).toBeNull();
  });
});
