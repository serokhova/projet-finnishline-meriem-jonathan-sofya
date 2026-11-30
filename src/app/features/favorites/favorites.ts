import { Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, exhaustMap, map, Observable, of, scan, startWith, switchMap, timer } from 'rxjs';
import { TrafficAlert } from '../../core/models/alert';
import { Departure } from '../../core/models/departure';
import { AlertsService } from '../../core/services/alerts-service';
import { FavoritesService } from '../../core/services/favorites-service';
import { StopsService } from '../../core/services/stops-service';
import { ModeBadge } from '../../shared/components/mode-badge/mode-badge';
import { DepartureTimePipe } from '../../shared/pipes/departure-time-pipe';
import { HelsinkiTimePipe } from '../../shared/pipes/helsinki-time-pipe';

const REFRESH_MS = 30_000;
// Nombre de prochains départs affichés par arrêt favori
const DEPARTURES_PER_STOP = 3;
// Au-delà, les perturbations sont résumées par un lien vers la page des alertes
const MAX_ALERTS_SHOWN = 2;

interface DeparturesState {
  status: 'loading' | 'ready' | 'error';
  byStop: Map<string, Departure[]>;
  updatedAt: number;
}

const NO_DEPARTURES: DeparturesState = { status: 'ready', byStop: new Map(), updatedAt: 0 };

// Favoris de la session : arrêts avec leurs prochains départs en direct, lignes et arrêts avec leurs perturbations, trajets
@Component({
  selector: 'app-favorites',
  imports: [NgTemplateOutlet, RouterLink, ModeBadge, DepartureTimePipe, HelsinkiTimePipe],
  templateUrl: './favorites.html',
})
export class Favorites {
  protected readonly favorites = inject(FavoritesService);
  private readonly stopsService = inject(StopsService);
  private readonly alertsService = inject(AlertsService);

  protected readonly maxAlerts = MAX_ALERTS_SHOWN;

  private readonly stopIds = computed(() => this.favorites.stops.items().map((stop) => stop.gtfsId));

  // Une seule requête pour tous les arrêts favoris, relancée toutes les 30 s et à chaque ajout / retrait
  protected readonly departures = toSignal(
    toObservable(this.stopIds).pipe(
      distinctUntilChanged((a, b) => a.join() === b.join()),
      switchMap((ids) => (ids.length ? this.watchDepartures(ids) : of(NO_DEPARTURES)))
    ),
    { initialValue: { ...NO_DEPARTURES, status: 'loading' } as DeparturesState }
  );

  // Perturbations chargées une fois ; une erreur n'empêche pas d'afficher les favoris
  private readonly alerts = toSignal(this.alertsService.getAlerts().pipe(catchError(() => of<TrafficAlert[]>([]))), {
    initialValue: [],
  });

  private readonly alertsByLine = computed(() => groupAlerts(this.alerts(), (alert) => alert.lines));
  private readonly alertsByStop = computed(() => groupAlerts(this.alerts(), (alert) => alert.stops));

  protected lineAlerts(gtfsId: string): TrafficAlert[] {
    return this.alertsByLine().get(gtfsId) ?? [];
  }

  protected stopAlerts(gtfsId: string): TrafficAlert[] {
    return this.alertsByStop().get(gtfsId) ?? [];
  }

  private watchDepartures(ids: string[]): Observable<DeparturesState> {
    return timer(0, REFRESH_MS).pipe(
      exhaustMap(() =>
        this.stopsService.getNextDepartures(ids, DEPARTURES_PER_STOP).pipe(
          map((byStop): DeparturesState => ({ status: 'ready', byStop, updatedAt: Date.now() })),
          catchError(() => of<DeparturesState>({ status: 'error', byStop: new Map(), updatedAt: Date.now() }))
        )
      ),
      // Échec d'un rafraîchissement : on garde les derniers départs connus
      scan((previous, next) => (next.status === 'error' && previous.byStop.size ? previous : next)),
      startWith<DeparturesState>({ ...NO_DEPARTURES, status: 'loading' })
    );
  }
}

// Index « identifiant de ligne ou d'arrêt → perturbations qui le concernent ».
// HSL publie souvent le même texte pour chaque nuit de travaux : un seul exemplaire par texte suffit ici.
function groupAlerts(alerts: TrafficAlert[], targets: (alert: TrafficAlert) => { gtfsId: string }[]) {
  const grouped = new Map<string, TrafficAlert[]>();
  for (const alert of alerts) {
    for (const { gtfsId } of targets(alert)) {
      const current = grouped.get(gtfsId) ?? [];
      if (!current.some((other) => other.header === alert.header)) {
        grouped.set(gtfsId, [...current, alert]);
      }
    }
  }
  return grouped;
}
