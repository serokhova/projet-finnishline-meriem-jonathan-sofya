import { LineSummary } from './line';
import { Stop } from './stop';

// Niveaux de gravité GTFS-RT renvoyés par Digitransit
export type AlertSeverity = 'INFO' | 'WARNING' | 'SEVERE' | 'UNKNOWN_SEVERITY' | 'UNDEFINED_SEVERITY';

// Perturbation du trafic (travaux, déviation, arrêt fermé…)
export interface TrafficAlert {
  id: string;
  header: string;
  description: string;
  severity: AlertSeverity;
  // Ex. « Detour », absent quand l'API ne le précise pas
  effect?: string;
  url?: string;
  // Période de validité, en secondes epoch
  start: number;
  end: number;
  // Modes concernés (BUS, TRAM…), déduits des lignes et des arrêts
  modes: string[];
  lines: LineSummary[];
  stops: Stop[];
}
