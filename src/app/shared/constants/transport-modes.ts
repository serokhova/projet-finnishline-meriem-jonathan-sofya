// Modes de transport HSL tels que renvoyés par l'API Digitransit
export type TransportMode = 'BUS' | 'TRAM' | 'RAIL' | 'SUBWAY' | 'FERRY';

// Couleurs officielles HSL par mode de transport
export const TRANSPORT_MODE_COLORS: Record<TransportMode, string> = {
  BUS: '#007AC9',
  TRAM: '#00985F',
  RAIL: '#8C4799',
  SUBWAY: '#FF6319',
  FERRY: '#00B9E4',
};

const DEFAULT_MODE_COLOR = '#666';

export function modeColor(mode?: string): string {
  return TRANSPORT_MODE_COLORS[mode as TransportMode] ?? DEFAULT_MODE_COLOR;
}
