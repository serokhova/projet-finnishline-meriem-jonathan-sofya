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
import { PageTitleService } from '../../../core/services/page-title-service';
import { LinesService } from '../../../core/services/lines-service';
import { DepartureGroup, StopSummary, StopsService } from '../../../core/services/stops-service';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';
import { modeColor } from '../../../shared/constants/transport-modes';
import { DepartureTimePipe } from '../../../shared/pipes/departure-time-pipe';
import { MapService } from '../../../shared/services/map-service';
import { formatHelsinkiTime } from '../../../shared/utils/helsinki-time';

const REFRESH_MS = 30_000;
const DEPARTURES_PER_LINE = 3;

interface OverviewState {
  status: 'loading' | 'ready' | 'not-found' | 'error';
  summary: StopSummary | null;
  updatedAt: number;
}

const LOADING: OverviewState = { status: 'loading', summary: null, updatedAt: 0 };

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
  private readonly pageTitle = inject(PageTitleService);
  protected readonly favorites = inject(FavoritesService);

  private readonly stopId$ = this.route.paramMap.pipe(
    map((params) => params.get('id') ?? ''),
    distinctUntilChanged()
  );

  protected readonly state = toSignal(this.stopId$.pipe(switchMap((id) => this.watchSummary(id))), {
    initialValue: LOADING,
  });

  protected readonly shownPattern = linkedSignal<string | undefined, string | null>({
    source: () => this.state().summary?.stop.gtfsId,
    computation: () => null,
  });

  private readonly patternRequests = new Subject<DepartureGroup>();

  constructor() {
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

    inject(DestroyRef).onDestroy(() => {
      this.mapService.pinStop(null);
      if (this.shownPattern()) this.mapService.clearRoute();
    });
  }

  toggleRoute(group: DepartureGroup): void {
    if (this.shownPattern() === group.patternCode) {
      this.shownPattern.set(null);
      this.mapService.clearRoute();
      return;
    }
    this.shownPattern.set(group.patternCode);
    this.patternRequests.next(group);
  }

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
      exhaustMap(() =>
        this.stopsService.getStopSummary(id, DEPARTURES_PER_LINE).pipe(
          map(
            (summary): OverviewState => ({ status: summary ? 'ready' : 'not-found', summary, updatedAt: Date.now() })
          ),
          catchError(() => of<OverviewState>({ status: 'error', summary: null, updatedAt: Date.now() }))
        )
      ),
      scan((previous, next) => (next.status === 'error' && previous.summary ? previous : next)),
      // Arrêt inexistant
      takeWhile((state) => state.status !== 'not-found', true),
      tap((state) => {
        if (!focusedOnMap && state.summary) {
          focusedOnMap = true;
          this.mapService.focusStop(state.summary.stop, { select: false });
          // Onglet : « Kamppi · H1241 — Finnish Line »
          this.pageTitle.setPageTitle(this.pageTitle.forStop(state.summary.stop));
        }
      }),
      startWith(LOADING)
    );
  }
}
