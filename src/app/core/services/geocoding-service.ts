import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';
import { LatLon } from '../models/lat-lon';
import { Place, PlaceKind } from '../models/place';

// API REST de géocodage Digitransit (Pelias) ; la clé est ajoutée par digitransitKeyInterceptor
const AUTOCOMPLETE_URL = 'https://api.digitransit.fi/geocoding/v1/autocomplete';
const MAX_RESULTS = 8;
// Arrêts et gares proposés en tête de liste, avant les adresses et lieux
const MAX_STOPS = 3;

// Résultats limités à la région HSL (même zone que GeolocationService)
const HSL_AREA_PARAMS = {
  'boundary.rect.min_lat': 59.9,
  'boundary.rect.max_lat': 60.5,
  'boundary.rect.min_lon': 24.3,
  'boundary.rect.max_lon': 25.5,
};

// Deux recherches séparées : mélangés, les arrêts HSL sont noyés parmi les commerces (« kamp » → « kampaamo »)
const STOPS_SEARCH = { sources: 'gtfsHSL', layers: 'station,stop' };
const PLACES_SEARCH = { sources: 'osm,oa,nlsfi', layers: 'venue,address,street,neighbourhood,localadmin' };

interface FeatureDto {
  geometry: { coordinates: [number, number] };
  properties: { id: string; name: string; label: string; layer: string };
}

@Service()
export class GeocodingService {
  private readonly http = inject(HttpClient);

  // `focus` : les lieux proches de ce point remontent en premier
  autocomplete(text: string, focus?: LatLon): Observable<Place[]> {
    return forkJoin([this.search(text, STOPS_SEARCH, focus), this.search(text, PLACES_SEARCH, focus)]).pipe(
      map(([stops, places]) => {
        // Les quais d'un même arrêt ont le même nom : un seul suffit pour choisir un point de départ
        const uniqueStops = [...new Map(stops.map((stop) => [stop.label, stop])).values()].slice(0, MAX_STOPS);
        return [...uniqueStops, ...places].slice(0, MAX_RESULTS);
      })
    );
  }

  private search(text: string, filter: { sources: string; layers: string }, focus?: LatLon): Observable<Place[]> {
    const params = {
      text,
      lang: 'en',
      ...filter,
      ...HSL_AREA_PARAMS,
      ...(focus ? { 'focus.point.lat': focus.lat, 'focus.point.lon': focus.lon } : {}),
    };

    return this.http
      .get<{ features: FeatureDto[] }>(AUTOCOMPLETE_URL, { params })
      .pipe(map(({ features }) => features.map(toPlace)));
  }
}

function toPlace({ geometry, properties }: FeatureDto): Place {
  const [lon, lat] = geometry.coordinates;
  // label = « Kamppi, Salomonkatu 8, Helsinki » : le nom, puis le reste en précision
  const comma = properties.label.indexOf(', ');
  const detail = properties.label.startsWith(properties.name) && comma > 0 ? properties.label.slice(comma + 2) : undefined;
  return { lat, lon, label: properties.name, detail, kind: toKind(properties.layer) };
}

function toKind(layer: string): PlaceKind {
  switch (layer) {
    case 'stop':
    case 'station':
      return 'stop';
    case 'address':
    case 'street':
      return 'address';
    case 'venue':
      return 'venue';
    default:
      return 'area';
  }
}
