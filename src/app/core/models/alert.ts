import { LineSummary } from './line';
import { Stop } from './stop';

export type AlertSeverity = 'INFO' | 'WARNING' | 'SEVERE' | 'UNKNOWN_SEVERITY' | 'UNDEFINED_SEVERITY';

// Perturbation du trafic (travaux, déviation, arrêt fermé…)
export interface TrafficAlert {
  id: string;
  header: string;
  description: string;
  severity: AlertSeverity;
  // Ex. « Detour »
  effect?: string;
  url?: string;
  start: number;
  end: number;
  // Modes concernés
  modes: string[];
  lines: LineSummary[];
  stops: Stop[];
}
