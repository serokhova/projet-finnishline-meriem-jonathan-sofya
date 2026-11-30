import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, Observable, of, startWith, switchMap } from 'rxjs';
import { Line } from '../../../core/models/line';
import { LinesService } from '../../../core/services/lines-service';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';

const DEBOUNCE_MS = 300;

interface SearchState {
  status: 'idle' | 'loading' | 'done' | 'error';
  lines: Line[];
}

const IDLE: SearchState = { status: 'idle', lines: [] };

@Component({
  selector: 'app-line-search',
  imports: [ReactiveFormsModule, RouterLink, ModeBadge],
  templateUrl: './line-search.html',
})
export class LineSearch {
  private readonly linesService = inject(LinesService);

  protected readonly query = new FormControl('', { nonNullable: true });

  // Même principe que la recherche d'arrêts ; un seul caractère suffit (lignes « 1 », « 7 »…)
  protected readonly state = toSignal(
    this.query.valueChanges.pipe(
      map((value) => value.trim()),
      debounceTime(DEBOUNCE_MS),
      distinctUntilChanged(),
      switchMap((name) => (name ? this.search(name) : of(IDLE)))
    ),
    { initialValue: IDLE }
  );

  private search(name: string): Observable<SearchState> {
    return this.linesService.searchLines(name).pipe(
      map((lines): SearchState => ({ status: 'done', lines })),
      catchError(() => of<SearchState>({ status: 'error', lines: [] })),
      startWith<SearchState>({ status: 'loading', lines: [] })
    );
  }
}
