import { LatLon } from './lat-lon';
import { Stop } from './stop';

// Ligne de transport (route GTFS) sous forme résumée : numéro et mode
export interface LineSummary {
  gtfsId: string;
  shortName: string;
  mode: string;
}

// Ligne avec son nom complet (ex. « Rautatientori-Koskela »)
export interface Line extends LineSummary {
  longName: string;
}

// Itinéraire d'une ligne dans un sens (directionId 0 = aller, 1 = retour)
export interface LinePattern {
  code: string;
  directionId: number;
  headsign: string;
  stops: Stop[];
  // Tracé du parcours sur la carte
  geometry: LatLon[];
}

export interface LineWithPatterns extends Line {
  agency?: string;
  patterns: LinePattern[];
}
