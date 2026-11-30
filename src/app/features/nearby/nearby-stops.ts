import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, filter, map, Observable, of, startWith, switchMap } from 'rxjs';
import { GeolocationService } from '../../core/services/geolocation-service';
import { NEARBY_MAX_STOPS, NearbyStop, StopsService } from '../../core/services/stops-service';
import { LatLon } from '../../core/models/lat-lon';
import { ModeBadge } from '../../shared/components/mode-badge/mode-badge';
import { PositionPicker } from '../../shared/components/position-picker/position-picker';

const RADIUS_OPTIONS = [300, 500, 1000];
const DEFAULT_RADIUS = 500;
// Au-delà, les lignes d'un arrêt sont résumées par « +N »
const MAX_LINES_SHOWN = 8;

interface NearbyState {
  status: 'waiting' | 'loading' | 'done' | 'error';
  stops: NearbyStop[];
}

@Component({
  selector: 'app-nearby-stops',
  imports: [RouterLink, ModeBadge, PositionPicker],
  templateUrl: './nearby-stops.html',
})
export class NearbyStops {
  private readonly geo = inject(GeolocationService);
  private readonly stopsService = inject(StopsService);

  protected readonly radiusOptions = RADIUS_OPTIONS;
  protected readonly radius = signal(DEFAULT_RADIUS);
  protected readonly maxLines = MAX_LINES_SHOWN;
  protected readonly maxStops = NEARBY_MAX_STOPS;

  // Nouvelle recherche à chaque changement de position ou de rayon
  protected readonly state = toSignal(
    combineLatest([
      toObservable(this.geo.position).pipe(filter((position) => position !== null)),
      toObservable(this.radius),
    ]).pipe(switchMap(([position, radius]) => this.load(position, radius))),
    { initialValue: { status: 'waiting', stops: [] } as NearbyState }
  );

  constructor() {
    // Page « autour de moi » : on demande la position si elle n'est pas encore connue
    if (!this.geo.position()) {
      this.geo.locate().pipe(takeUntilDestroyed()).subscribe();
    }
  }

  private load(position: LatLon, radius: number): Observable<NearbyState> {
    return this.stopsService.getNearbyStops(position, radius).pipe(
      map((stops): NearbyState => ({ status: 'done', stops })),
      catchError(() => of<NearbyState>({ status: 'error', stops: [] })),
      startWith<NearbyState>({ status: 'loading', stops: [] })
    );
  }
}
