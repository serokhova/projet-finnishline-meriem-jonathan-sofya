import { LatLon } from './lat-lon';
import { Stop } from './stop';

export interface LineSummary {
  gtfsId: string;
  shortName: string;
  mode: string;
}

export interface Line extends LineSummary {
  longName: string;
}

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
