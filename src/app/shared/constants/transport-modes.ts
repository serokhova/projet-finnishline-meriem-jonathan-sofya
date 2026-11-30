export type TransportMode = 'BUS' | 'TRAM' | 'RAIL' | 'SUBWAY' | 'FERRY';

export const TRANSPORT_MODE_COLORS: Record<TransportMode, string> = {
  BUS: '#007AC9',
  TRAM: '#00985F',
  RAIL: '#8C4799',
  SUBWAY: '#FF6319',
  FERRY: '#00B9E4',
};

export const TRANSPORT_MODE_LABELS: Record<TransportMode, string> = {
  BUS: 'Bus',
  TRAM: 'Tram',
  RAIL: 'Train',
  SUBWAY: 'Metro',
  FERRY: 'Ferry',
};

const DEFAULT_MODE_COLOR = '#666';

function isTransportMode(mode?: string): mode is TransportMode {
  return !!mode && mode in TRANSPORT_MODE_COLORS;
}

export function modeColor(mode?: string): string {
  return isTransportMode(mode) ? TRANSPORT_MODE_COLORS[mode] : DEFAULT_MODE_COLOR;
}

export function modeLabel(mode?: string): string {
  return isTransportMode(mode) ? TRANSPORT_MODE_LABELS[mode] : 'Transport';
}

export function modeIcon(mode?: string): string | null {
  return isTransportMode(mode) ? `transport/${mode.toLowerCase()}.svg` : null;
}

export function modeStopIcon(mode?: string): string | null {
  return isTransportMode(mode) ? `stop-icons/${mode.toLowerCase()}.svg` : null;
}
