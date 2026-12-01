import { LineSummary } from './line';
import { Stop } from './stop';

export type AlertSeverity = 'INFO' | 'WARNING' | 'SEVERE' | 'UNKNOWN_SEVERITY' | 'UNDEFINED_SEVERITY';

export interface TrafficAlert {
  id: string;
  header: string;
  description: string;
  severity: AlertSeverity;
  effect?: string;
  url?: string;
  start: number;
  end: number;
  modes: string[];
  lines: LineSummary[];
  stops: Stop[];
}
