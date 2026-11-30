import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, Observable, of, startWith, switchMap } from 'rxjs';
import { Stop } from '../../../core/models/stop';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';
import { StopsService } from '../../../core/services/stops-service';
import { MapService } from '../../../shared/services/map-service';

const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 300;

interface SearchState {
  status: 'idle' | 'loading' | 'done' | 'error';
  stops: Stop[];
}

const IDLE: SearchState = { status: 'idle', stops: [] };

@Component({
  selector: 'app-stop-search',
  imports: [ReactiveFormsModule, RouterLink, ModeBadge],
  templateUrl: './stop-search.html',
})
export class StopSearch {
  private readonly stopsService = inject(StopsService);
  private readonly mapService = inject(MapService);

  protected readonly minLength = MIN_QUERY_LENGTH;
  protected readonly query = new FormControl('', { nonNullable: true });

  protected readonly state = toSignal(
    this.query.valueChanges.pipe(
      map((value) => value.trim()),
      debounceTime(DEBOUNCE_MS),
      distinctUntilChanged(),
      switchMap((name) => (name.length < MIN_QUERY_LENGTH ? of(IDLE) : this.search(name)))
    ),
    { initialValue: IDLE }
  );

  // Comme un clic sur la carte : la carte va à l'arrêt, le marque d'un repère et ouvre sa popup,
  // sans attendre le chargement de la page de l'arrêt
  showOnMap(stop: Stop): void {
    this.mapService.focusStop(stop);
  }

  private search(name: string): Observable<SearchState> {
    return this.stopsService.searchStops(name).pipe(
      map((stops): SearchState => ({ status: 'done', stops })),
      catchError(() => of<SearchState>({ status: 'error', stops: [] })),
      startWith<SearchState>({ status: 'loading', stops: [] })
    );
  }
}
