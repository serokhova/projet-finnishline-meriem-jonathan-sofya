import { Component, DestroyRef, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  exhaustMap,
  map,
  Observable,
  of,
  scan,
  startWith,
  switchMap,
  takeWhile,
  tap,
  timer,
} from 'rxjs';
import { FavoritesService } from '../../../core/services/favorites-service';
import { MapService } from '../../../shared/services/map-service';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';
import { DepartureTimePipe } from '../../../shared/pipes/departure-time-pipe';
import { HelsinkiTimePipe } from '../../../shared/pipes/helsinki-time-pipe';
import { StopWithDepartures, StopsService } from '../../../core/services/stops-service';

const REFRESH_MS = 30_000;
// En dessous d'une minute, le retard n'est pas signalé (comme sur les panneaux HSL)
const DELAY_THRESHOLD_S = 60;

interface BoardState {
  status: 'loading' | 'ready' | 'not-found' | 'error';
  data: StopWithDepartures | null;
  updatedAt: number;
  // true si le dernier rafraîchissement a échoué : on garde les données précédentes
  stale: boolean;
}

const LOADING: BoardState = { status: 'loading', data: null, updatedAt: 0, stale: false };

@Component({
  selector: 'app-stop-departures',
  imports: [RouterLink, DecimalPipe, ModeBadge, DepartureTimePipe, HelsinkiTimePipe],
  templateUrl: './stop-departures.html',
})
export class StopDepartures {
  private readonly route = inject(ActivatedRoute);
  private readonly stopsService = inject(StopsService);
  private readonly mapService = inject(MapService);
  protected readonly favorites = inject(FavoritesService);

  protected readonly delayThreshold = DELAY_THRESHOLD_S;
  protected readonly refreshSeconds = REFRESH_MS / 1000;

  constructor() {
    // L'arrêt reste mis en évidence sur la carte tant que son tableau est affiché
    inject(DestroyRef).onDestroy(() => this.mapService.pinStop(null));
  }

  private readonly stopId$ = this.route.paramMap.pipe(
    map((params) => params.get('id') ?? ''),
    distinctUntilChanged()
  );
  protected readonly stopId = toSignal(this.stopId$, { initialValue: '' });

  // Changement d'arrêt (paramètre :id) → nouveau cycle de rafraîchissement toutes les 30 s
  protected readonly state = toSignal(this.stopId$.pipe(switchMap((id) => this.watchDepartures(id))), {
    initialValue: LOADING,
  });

  private watchDepartures(id: string): Observable<BoardState> {
    let focusedOnMap = false;

    return timer(0, REFRESH_MS).pipe(
      // exhaustMap : on ignore un tick si la requête précédente n'est pas terminée
      exhaustMap(() => this.loadOnce(id)),
      scan((previous, next) => (next.status === 'error' && previous.data ? { ...previous, stale: true } : next)),
      // Arrêt inexistant : inutile de continuer à interroger l'API
      takeWhile((state) => state.status !== 'not-found', true),
      tap((state) => {
        if (!focusedOnMap && state.data) {
          focusedOnMap = true;
          this.mapService.focusStop(state.data.stop, { select: false });
        }
      }),
      startWith(LOADING)
    );
  }

  private loadOnce(id: string): Observable<BoardState> {
    return this.stopsService.getDepartures(id).pipe(
      map(
        (data): BoardState => ({ status: data ? 'ready' : 'not-found', data, updatedAt: Date.now(), stale: false })
      ),
      catchError(() => of<BoardState>({ status: 'error', data: null, updatedAt: Date.now(), stale: false }))
    );
  }
}
