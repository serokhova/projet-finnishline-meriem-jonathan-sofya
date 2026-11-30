import { LatLon } from './lat-lon';
import { Line } from './line';

export interface LegPlace {
  name: string;
  stopId?: string;
  platform?: string;
}

export interface Leg {
  mode: string;
  start: number;
  end: number;
  delaySeconds: number;
  realtime: boolean;
  duration: number;
  distance: number;
  from: LegPlace;
  to: LegPlace;
  // Absents pour une étape à pied
  line?: Line;
  headsign?: string;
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
