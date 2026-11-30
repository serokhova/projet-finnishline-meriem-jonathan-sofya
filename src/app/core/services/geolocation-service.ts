import { Service, signal } from '@angular/core';
import { catchError, finalize, map, Observable, of, tap } from 'rxjs';
import { LatLon } from '../models/lat-lon';

// gps : position réelle ; fallback : position par défaut ; manual : choisie par l'utilisateur
export type PositionSource = 'gps' | 'fallback' | 'manual';
export type FallbackReason = 'denied' | 'unavailable' | 'outside-area';

export interface UserPosition extends LatLon {
  source: PositionSource;
  label: string;
  fallbackReason?: FallbackReason;
}

export interface Place extends LatLon {
  label: string;
}

// Lieux proposés pour choisir sa position à la main (démo hors d'Helsinki)
export const HELSINKI_PLACES: Place[] = [
  { label: 'Rautatientori (city centre)', lat: 60.1710, lon: 24.9414 },
  { label: 'Kamppi', lat: 60.1690, lon: 24.9320 },
  { label: 'Pasila', lat: 60.1986, lon: 24.9335 },
  { label: 'Itäkeskus', lat: 60.2100, lon: 25.0820 },
  { label: 'Aalto University (Otaniemi)', lat: 60.1845, lon: 24.8270 },
];

const DEFAULT_PLACE = HELSINKI_PLACES[0];

// Zone desservie par HSL (approximation rectangulaire de la région d'Helsinki)
const HSL_AREA = { minLat: 59.9, maxLat: 60.5, minLon: 24.3, maxLon: 25.5 };

const GEOLOCATION_OPTIONS: PositionOptions = { timeout: 10_000, maximumAge: 60_000 };

// Position de l'utilisateur partagée par toute l'application (arrêts à proximité, itinéraire…).
// Toujours dans la zone HSL : sinon on se rabat sur le centre d'Helsinki.
@Service()
export class GeolocationService {
  private readonly _position = signal<UserPosition | null>(null);
  readonly position = this._position.asReadonly();

  private readonly _locating = signal(false);
  readonly locating = this._locating.asReadonly();

  // Demande la position GPS une seule fois (pas de suivi continu)
  locate(): Observable<UserPosition> {
    this._locating.set(true);

    return currentPosition().pipe(
      map(({ coords }) =>
        isInHslArea(coords.latitude, coords.longitude)
          ? { lat: coords.latitude, lon: coords.longitude, source: 'gps' as const, label: 'Your location' }
          : fallback('outside-area')
      ),
      catchError((error: unknown) => of(fallback(isPermissionDenied(error) ? 'denied' : 'unavailable'))),
      tap((position) => this._position.set(position)),
      finalize(() => this._locating.set(false))
    );
  }

  setManual(place: Place): void {
    this._position.set({ ...place, source: 'manual' });
  }
}

function currentPosition(): Observable<GeolocationPosition> {
  return new Observable<GeolocationPosition>((subscriber) => {
    if (!('geolocation' in navigator)) {
      subscriber.error(new Error('Geolocation is not supported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        subscriber.next(position);
        subscriber.complete();
      },
      (error) => subscriber.error(error),
      GEOLOCATION_OPTIONS
    );
  });
}

function isInHslArea(lat: number, lon: number): boolean {
  return lat >= HSL_AREA.minLat && lat <= HSL_AREA.maxLat && lon >= HSL_AREA.minLon && lon <= HSL_AREA.maxLon;
}

function isPermissionDenied(error: unknown): boolean {
  return (error as GeolocationPositionError | null)?.code === GeolocationPositionError.PERMISSION_DENIED;
}

function fallback(reason: FallbackReason): UserPosition {
  return { lat: DEFAULT_PLACE.lat, lon: DEFAULT_PLACE.lon, source: 'fallback', label: DEFAULT_PLACE.label, fallbackReason: reason };
}
