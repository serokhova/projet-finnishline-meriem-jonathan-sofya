import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { TrafficAlert } from '../../core/models/alert';
import { Stop } from '../../core/models/stop';
import { AlertsService } from '../../core/services/alerts-service';
import { ModeBadge } from '../../shared/components/mode-badge/mode-badge';
import { TRANSPORT_MODE_LABELS, TransportMode } from '../../shared/constants/transport-modes';
import { HelsinkiDateTimePipe } from '../../shared/pipes/helsinki-date-time-pipe';
import { HelsinkiTimePipe } from '../../shared/pipes/helsinki-time-pipe';

// Au-delà, les arrêts d'une perturbation sont résumés par « +N »
const MAX_STOPS_SHOWN = 6;

interface AlertsState {
  status: 'loading' | 'done' | 'error';
  alerts: TrafficAlert[];
  loadedAt: number;
}

@Component({
  selector: 'app-alerts',
  imports: [FormsModule, RouterLink, ModeBadge, HelsinkiDateTimePipe, HelsinkiTimePipe],
  templateUrl: './alerts.html',
})
export class Alerts {
  private readonly alertsService = inject(AlertsService);

  protected readonly modeOptions = Object.entries(TRANSPORT_MODE_LABELS) as [TransportMode, string][];
  protected readonly maxStops = MAX_STOPS_SHOWN;

  // Filtres du formulaire (template-driven : liés par [(ngModel)] directement aux signals)
  protected readonly mode = signal<TransportMode | ''>('');
  protected readonly warningsOnly = signal(false);
  protected readonly activeOnly = signal(false);
  protected readonly search = signal('');

  // Bouton « Refresh » : chaque clic relance le chargement
  private readonly refresh$ = new Subject<void>();

  protected readonly state = toSignal(
    this.refresh$.pipe(
      startWith(undefined),
      switchMap(() => this.load())
    ),
    { initialValue: { status: 'loading', alerts: [], loadedAt: 0 } as AlertsState }
  );

  protected readonly filtered = computed(() => {
    const { alerts, loadedAt } = this.state();
    const nowS = loadedAt / 1000;
    const mode = this.mode();
    const query = this.search().trim().toLowerCase();

    return alerts.filter(
      (alert) =>
        (!mode || alert.modes.includes(mode)) &&
        (!this.warningsOnly() || alert.severity === 'WARNING' || alert.severity === 'SEVERE') &&
        (!this.activeOnly() || isActive(alert, nowS)) &&
        (!query || matches(alert, query))
    );
  });

  protected readonly hasFilters = computed(
    () => !!this.mode() || this.warningsOnly() || this.activeOnly() || !!this.search().trim()
  );

  reload(): void {
    this.refresh$.next();
  }

  resetFilters(): void {
    this.mode.set('');
    this.warningsOnly.set(false);
    this.activeOnly.set(false);
    this.search.set('');
  }

  // Les deux quais d'un même arrêt portent le même nom : on n'affiche le nom qu'une fois
  protected stopsByName(alert: TrafficAlert): Stop[] {
    return [...new Map(alert.stops.map((stop) => [stop.name, stop])).values()];
  }

  protected isActive(alert: TrafficAlert): boolean {
    return isActive(alert, this.state().loadedAt / 1000);
  }

  private load(): Observable<AlertsState> {
    return this.alertsService.getAlerts().pipe(
      map((alerts): AlertsState => ({ status: 'done', alerts, loadedAt: Date.now() })),
      catchError(() => of<AlertsState>({ status: 'error', alerts: [], loadedAt: Date.now() })),
      startWith<AlertsState>({ status: 'loading', alerts: [], loadedAt: 0 })
    );
  }
}

function isActive(alert: TrafficAlert, nowS: number): boolean {
  return alert.start <= nowS && nowS <= alert.end;
}

// En dessous, « 7 » trouverait aussi « 173 » dans le texte : on ne compare alors que les numéros de ligne
const MIN_TEXT_QUERY_LENGTH = 3;

// Recherche par numéro de ligne exact (« 55 ») ou par mot du texte / nom d'arrêt (« Kamppi »)
function matches(alert: TrafficAlert, query: string): boolean {
  if (alert.lines.some((line) => line.shortName.toLowerCase() === query)) {
    return true;
  }
  return (
    query.length >= MIN_TEXT_QUERY_LENGTH &&
    (alert.header.toLowerCase().includes(query) || alert.stops.some((stop) => stop.name.toLowerCase().includes(query)))
  );
}
