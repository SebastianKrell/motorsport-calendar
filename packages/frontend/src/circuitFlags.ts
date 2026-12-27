// Best-effort Zuordnung bekannter Streckennamen zu einem Länder-Flaggenemoji.
// Reine Textheuristik (Teilstring-Match, case-insensitive) auf Basis der
// Circuit-Namen, die die Adapter liefern -- unbekannte/neue Strecken liefern
// bewusst `null` statt eine falsche Flagge zu raten. Dritter Wert: IANA-Zone
// der Strecke für die Ortszeit-Anzeige.
const CIRCUIT_COUNTRY_PATTERNS: [RegExp, string, string][] = [
  [/n[uü]rburgring/i, '🇩🇪', 'Europe/Berlin'],
  [/hockenheim/i, '🇩🇪', 'Europe/Berlin'],
  [/oschersleben/i, '🇩🇪', 'Europe/Berlin'],
  [/sachsenring/i, '🇩🇪', 'Europe/Berlin'],
  [/lausitzring/i, '🇩🇪', 'Europe/Berlin'],
  [/norisring/i, '🇩🇪', 'Europe/Berlin'],
  [/tempelhof/i, '🇩🇪', 'Europe/Berlin'],
  [/\bspa\b/i, '🇧🇪', 'Europe/Brussels'],
  [/zolder/i, '🇧🇪', 'Europe/Brussels'],
  [/silverstone/i, '🇬🇧', 'Europe/London'],
  [/donington/i, '🇬🇧', 'Europe/London'],
  [/brands hatch/i, '🇬🇧', 'Europe/London'],
  [/oulton park/i, '🇬🇧', 'Europe/London'],
  [/snetterton/i, '🇬🇧', 'Europe/London'],
  [/goodwood/i, '🇬🇧', 'Europe/London'],
  [/zandvoort/i, '🇳🇱', 'Europe/Amsterdam'],
  [/assen/i, '🇳🇱', 'Europe/Amsterdam'],
  [/paul ricard/i, '🇫🇷', 'Europe/Paris'],
  [/le mans|du mans/i, '🇫🇷', 'Europe/Paris'],
  [/monte carlo|monaco/i, '🇲🇨', 'Europe/Monaco'],
  [/magny-?cours/i, '🇫🇷', 'Europe/Paris'],
  [/monza/i, '🇮🇹', 'Europe/Rome'],
  [/imola|enzo e dino ferrari/i, '🇮🇹', 'Europe/Rome'],
  [/mugello/i, '🇮🇹', 'Europe/Rome'],
  [/vallelunga/i, '🇮🇹', 'Europe/Rome'],
  [/misano/i, '🇮🇹', 'Europe/Rome'],
  [/jerez/i, '🇪🇸', 'Europe/Madrid'],
  [/catalunya|barcelona|madrid|jarama/i, '🇪🇸', 'Europe/Madrid'],
  [/hungaroring|budapest/i, '🇭🇺', 'Europe/Budapest'],
  [/istanbul/i, '🇹🇷', 'Europe/Istanbul'],
  [/estoril|algarve|portim[aã]o/i, '🇵🇹', 'Europe/Lisbon'],
  [/red bull ring|spielberg/i, '🇦🇹', 'Europe/Vienna'],
  [/suzuka/i, '🇯🇵', 'Asia/Tokyo'],
  [/fuji/i, '🇯🇵', 'Asia/Tokyo'],
  [/sugo/i, '🇯🇵', 'Asia/Tokyo'],
  [/motegi|okayama|tokyo/i, '🇯🇵', 'Asia/Tokyo'],
  [/sepang/i, '🇲🇾', 'Asia/Kuala_Lumpur'],
  [/buriram|chang international/i, '🇹🇭', 'Asia/Bangkok'],
  [/shanghai|beijing|haitang bay|sanya/i, '🇨🇳', 'Asia/Shanghai'],
  [/zhuhai/i, '🇨🇳', 'Asia/Shanghai'],
  [/yas marina/i, '🇦🇪', 'Asia/Dubai'],
  [/dubai autodrome/i, '🇦🇪', 'Asia/Dubai'],
  [/losail|lusail|doha/i, '🇶🇦', 'Asia/Qatar'],
  [/jeddah/i, '🇸🇦', 'Asia/Riyadh'],
  [/kyalami/i, '🇿🇦', 'Africa/Johannesburg'],
  [/bahrain|sakhir/i, '🇧🇭', 'Asia/Bahrain'],
  [/bathurst|mount panorama/i, '🇦🇺', 'Australia/Sydney'],
  [/adelaide/i, '🇦🇺', 'Australia/Adelaide'],
  [/albert park|melbourne/i, '🇦🇺', 'Australia/Melbourne'],
  [/interlagos|s[aã]o paulo/i, '🇧🇷', 'America/Sao_Paulo'],
  [/mexico city|hermanos rodr[ií]guez/i, '🇲🇽', 'America/Mexico_City'],
  [/circuit of the americas|circuit des am[eé]riques|austin|cota\b/i, '🇺🇸', 'America/Chicago'],
  [/daytona/i, '🇺🇸', 'America/New_York'],
  [/sebring/i, '🇺🇸', 'America/New_York'],
  [/indianapolis/i, '🇺🇸', 'America/Indiana/Indianapolis'],
  [/long beach/i, '🇺🇸', 'America/Los_Angeles'],
  [/road america/i, '🇺🇸', 'America/Chicago'],
  [/watkins glen/i, '🇺🇸', 'America/New_York'],
  [/laguna seca/i, '🇺🇸', 'America/Los_Angeles'],
  [/detroit/i, '🇺🇸', 'America/Detroit'],
  [/virginia international|\bvir\b/i, '🇺🇸', 'America/New_York'],
  [/barber motorsports/i, '🇺🇸', 'America/Chicago'],
  [/road atlanta/i, '🇺🇸', 'America/New_York'],
  [/sonoma/i, '🇺🇸', 'America/Los_Angeles'],
  [/las vegas/i, '🇺🇸', 'America/Los_Angeles'],
  [/miami/i, '🇺🇸', 'America/New_York'],
  [/canadian tire motorsport park|gilles villeneuve|montr[eé]al/i, '🇨🇦', 'America/Toronto'],
  [/baku/i, '🇦🇿', 'Asia/Baku'],
  [/marina bay|singapore/i, '🇸🇬', 'Asia/Singapore'],
];

export function getCircuitFlag(circuit: string): string | null {
  const match = CIRCUIT_COUNTRY_PATTERNS.find(([pattern]) => pattern.test(circuit));
  return match?.[1] ?? null;
}

const countryNames = new Intl.DisplayNames('de', { type: 'region' });

export function getCircuitCountry(circuit: string) {
  const flag = getCircuitFlag(circuit);
  if (!flag) return null;
  // A flag consists of two regional indicators, starting with U+1F1E6 for A.
  const region = [...flag].map((c) => String.fromCharCode(65 + c.codePointAt(0)! - 0x1f1e6)).join('');
  const name = countryNames.of(region);
  return name ? { flag, name } : null;
}

export function getCircuitTimeZone(circuit: string): string | null {
  const match = CIRCUIT_COUNTRY_PATTERNS.find(([pattern]) => pattern.test(circuit));
  return match?.[2] ?? null;
}
