import { describe, expect, it } from 'vitest';
import { resolveBroadcasters } from './broadcasters.js';

const config = {
  wec: {
    default: {
      broadcasters: [{ name: 'FIAWEC+', type: 'streaming-paid' }],
      verifiedAt: '2026-08-01',
    },
    events: [
      {
        match: 'Le Mans',
        broadcasters: [{ name: 'Eurosport 1', type: 'free-tv' }],
        verifiedAt: '2026-08-20',
      },
    ],
  },
};

describe('resolveBroadcasters', () => {
  it('wendet Event-Ausnahmen ohne Beachtung der Großschreibung an', () => {
    const result = resolveBroadcasters(config, { series: 'wec', eventName: '24 HOURS OF LE MANS', sessionType: 'race' });

    expect(result).toEqual({
      broadcasters: [{ name: 'Eurosport 1', type: 'free-tv' }],
      verifiedAt: '2026-08-20',
      unverified: false,
    });
  });

  it('reicht unverified: true aus der YAML durch', () => {
    const unverifiedConfig = {
      gt_open: { default: { broadcasters: [{ name: 'YouTube', type: 'free-stream' }], verifiedAt: '2026-08-22', unverified: true } },
    };
    expect(resolveBroadcasters(unverifiedConfig, { series: 'gt_open', eventName: 'Spa', sessionType: 'race' }).unverified).toBe(true);
  });

  it('verwendet andernfalls die Serien-Vorgabe', () => {
    const result = resolveBroadcasters(config, { series: 'wec', eventName: '6 Hours of Spa', sessionType: 'race' });

    expect(result.broadcasters).toEqual([{ name: 'FIAWEC+', type: 'streaming-paid' }]);
  });

  it('liefert für nicht konfigurierte Serien eine leere Zuordnung', () => {
    expect(resolveBroadcasters(config, { series: 'super_gt', eventName: 'Fuji', sessionType: 'race' })).toEqual({
      broadcasters: [],
      verifiedAt: null,
      unverified: false,
    });
  });

  it('wendet sessionTypes-Ausnahmen nur auf die genannten Sessiontypen an', () => {
    const feConfig = {
      fe: {
        default: { broadcasters: [{ name: 'Formula E App', type: 'free-stream' }], verifiedAt: '2026-12-01' },
        events: [
          { sessionTypes: ['quali', 'race'] as const, broadcasters: [{ name: 'DF1', type: 'free-tv' }], verifiedAt: '2026-12-01' },
        ],
      },
    };
    const config = feConfig as unknown as Parameters<typeof resolveBroadcasters>[0];
    expect(resolveBroadcasters(config, { series: 'fe', eventName: 'Miami ePrix', sessionType: 'race' }).broadcasters).toEqual([
      { name: 'DF1', type: 'free-tv' },
    ]);
    expect(resolveBroadcasters(config, { series: 'fe', eventName: 'Miami ePrix', sessionType: 'fp' }).broadcasters).toEqual([
      { name: 'Formula E App', type: 'free-stream' },
    ]);
  });

  it('verknüpft match und sessionTypes mit UND', () => {
    const wecConfig = {
      wec: {
        default: { broadcasters: [{ name: 'Eurosport', type: 'pay-tv' }], verifiedAt: '2026-12-01' },
        events: [
          {
            match: 'Le Mans',
            sessionTypes: ['race'],
            broadcasters: [{ name: 'RTL Nitro', type: 'free-tv' }],
            verifiedAt: '2026-12-01',
          },
        ],
      },
    };
    const config = wecConfig as unknown as Parameters<typeof resolveBroadcasters>[0];
    const resolve = (eventName: string, sessionType: 'race' | 'quali') =>
      resolveBroadcasters(config, { series: 'wec', eventName, sessionType }).broadcasters[0].name;
    expect(resolve('24 Hours of Le Mans', 'race')).toBe('RTL Nitro');
    expect(resolve('24 Hours of Le Mans', 'quali')).toBe('Eurosport');
    expect(resolve('6 Hours of Spa', 'race')).toBe('Eurosport');
  });
});
