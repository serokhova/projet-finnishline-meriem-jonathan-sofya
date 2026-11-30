import { LatLon } from '../../core/models/lat-lon';

// Région desservie par HSL et par l'API Digitransit « hsl » : Helsinki, Espoo, Vantaa, Kauniainen, Kerava,
// Kirkkonummi, Sipoo, Tuusula et Siuntio (rectangle englobant).
// Carte, recherche de lieux et géolocalisation restent dans cette zone.
export const HSL_AREA = { minLat: 59.9, maxLat: 60.55, minLon: 23.95, maxLon: 25.6 };

export function isInHslArea({ lat, lon }: LatLon): boolean {
  return lat >= HSL_AREA.minLat && lat <= HSL_AREA.maxLat && lon >= HSL_AREA.minLon && lon <= HSL_AREA.maxLon;
}
