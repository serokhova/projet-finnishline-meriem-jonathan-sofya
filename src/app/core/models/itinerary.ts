import { LatLon } from './lat-lon';
import { Line } from './line';

// Extrémité d'une étape : arrêt (avec quai) ou point quelconque (origine, destination)
export interface LegPlace {
  name: string;
  stopId?: string;
  platform?: string;
}

// Étape d'un trajet : à pied ou à bord d'une ligne
export interface Leg {
  // WALK, BUS, TRAM, RAIL, SUBWAY, FERRY…
  mode: string;
  // Heures en millisecondes epoch (temps réel si disponible)
  start: number;
  end: number;
  // Retard au départ, en secondes (0 si à l'heure ou inconnu)
  delaySeconds: number;
  realtime: boolean;
  // Durée en secondes, distance en mètres
  duration: number;
  distance: number;
  from: LegPlace;
  to: LegPlace;
  // Absents pour une étape à pied
  line?: Line;
  headsign?: string;
  // Nombre d'arrêts parcourus à bord
  stopCount: number;
  path: LatLon[];
}

// Option de trajet proposée par le calculateur
export interface Itinerary {
  start: number;
  end: number;
  duration: number;
  walkDistance: number;
  transfers: number;
  legs: Leg[];
}
