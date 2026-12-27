import type { getCircuitCountry } from '../circuitFlags';

export function RaceHost({ country }: { country: ReturnType<typeof getCircuitCountry> }) {
  return country && <span className="race-host"><span aria-hidden="true">{country.flag}</span> {country.name}</span>;
}
