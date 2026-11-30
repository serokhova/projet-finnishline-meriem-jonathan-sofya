import { Component, DestroyRef, inject, linkedSignal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
  Subject,
  switchMap,
  takeWhile,
  tap,
  timer,
} from 'rxjs';
import { FavoritesService } from '../../../core/services/favorites-service';
import { LinesService } from '../../../core/services/lines-service';
import { DepartureGroup, StopSummary, StopsService } from '../../../core/services/stops-service';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';
import { modeColor } from '../../../shared/constants/transport-modes';
import { DepartureTimePipe } from '../../../shared/pipes/departure-time-pipe';
import { MapService } from '../../../shared/services/map-service';
import { formatHelsinkiTime } from '../../../shared/utils/helsinki-time';

const REFRESH_MS = 30_000;
// Passages affichés par ligne : le prochain en grand, les suivants en petit
const DEPARTURES_PER_LINE = 3;

interface OverviewState {
  status: 'loading' | 'ready' | 'not-found' | 'error';
  summary: StopSummary | null;
  updatedAt: number;
}

const LOADING: OverviewState = { status: 'loading', summary: null, updatedAt: 0 };

// Page d'un arrêt : lignes qui le desservent et prochains passages par ligne et direction.
// Le tableau complet des départs est sur /stops/:id/schedule.
@Component({
  selector: 'app-stop-overview',
  imports: [RouterLink, ModeBadge, DepartureTimePipe],
  templateUrl: './stop-overview.html',
  styleUrl: './stop-overview.scss',
})
export class StopOverview {
  private readonly route = inject(ActivatedRoute);
  private readonly stopsService = inject(StopsService);
  private readonly linesService = inject(LinesService);
  private readonly mapService = inject(MapService);
  protected readonly favorites = inject(FavoritesService);

  private readonly stopId$ = this.route.paramMap.pipe(
    map((params) => params.get('id') ?? ''),
    distinctUntilChanged()
  );

  // Changement d'arrêt → nouveau cycle de rafraîchissement toutes les 30 s
  protected readonly state = toSignal(this.stopId$.pipe(switchMap((id) => this.watchSummary(id))), {
    initialValue: LOADING,
  });

  // Itinéraire dont le parcours est affiché sur la carte ; réinitialisé à chaque nouvel arrêt
  protected readonly shownPattern = linkedSignal<string | undefined, string | null>({
    source: () => this.state().summary?.stop.gtfsId,
    computation: () => null,
  });

  private readonly patternRequests = new Subject<DepartureGroup>();

  constructor() {
    // switchMap : un nouveau clic annule le chargement du parcours précédent
    this.patternRequests
      .pipe(
        switchMap((group) =>
          this.linesService.getPattern(group.patternCode).pipe(
            map((pattern) => ({ pattern, color: modeColor(group.line.mode) })),
            catchError(() => of(null))
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe((result) => {
        if (result?.pattern) {
          this.mapService.showLine(result.pattern.geometry, result.pattern.stops, result.color);
        }
      });

    // En quittant la page : plus d'arrêt mis en évidence ni de parcours affiché
    inject(DestroyRef).onDestroy(() => {
      this.mapService.pinStop(null);
      if (this.shownPattern()) this.mapService.clearRoute();
    });
  }

  // Clic sur une ligne : affiche son parcours (dans cette direction) ; second clic : le masque
  toggleRoute(group: DepartureGroup): void {
    if (this.shownPattern() === group.patternCode) {
      this.shownPattern.set(null);
      this.mapService.clearRoute();
      return;
    }
    this.shownPattern.set(group.patternCode);
    this.patternRequests.next(group);
  }

  // Passages suivants : « 17, 34 min » dans l'heure, sinon heures exactes « 15:20, 15:50 »
  protected laterDepartures(group: DepartureGroup): string {
    const later = group.departures.slice(1);
    if (!later.length) return '';
    const now = this.state().updatedAt;
    const minutes = later.map((departure) => Math.max(0, Math.floor((departure.departureTime * 1000 - now) / 60_000)));
    return minutes.every((m) => m < 60)
      ? `${minutes.join(', ')} min`
      : later.map((departure) => formatHelsinkiTime(departure.departureTime * 1000)).join(', ');
  }

  private watchSummary(id: string): Observable<OverviewState> {
    let focusedOnMap = false;

    return timer(0, REFRESH_MS).pipe(
      // exhaustMap : on ignore un tick si la requête précédente n'est pas terminée
      exhaustMap(() =>
        this.stopsService.getStopSummary(id, DEPARTURES_PER_LINE).pipe(
          map(
            (summary): OverviewState => ({ status: summary ? 'ready' : 'not-found', summary, updatedAt: Date.now() })
          ),
          catchError(() => of<OverviewState>({ status: 'error', summary: null, updatedAt: Date.now() }))
        )
      ),
      // Échec d'un rafraîchissement : on garde le dernier résumé connu
      scan((previous, next) => (next.status === 'error' && previous.summary ? previous : next)),
      // Arrêt inexistant : inutile de continuer à interroger l'API
      takeWhile((state) => state.status !== 'not-found', true),
      tap((state) => {
        if (!focusedOnMap && state.summary) {
          focusedOnMap = true;
          this.mapService.focusStop(state.summary.stop, { select: false });
        }
      }),
      startWith(LOADING)
    );
  }
}
