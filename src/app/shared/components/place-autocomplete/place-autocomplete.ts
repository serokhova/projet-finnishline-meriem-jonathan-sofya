import { Component, computed, DestroyRef, inject, input, linkedSignal, model, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { Place } from '../../../core/models/place';
import { GeocodingService } from '../../../core/services/geocoding-service';
import { GeolocationService } from '../../../core/services/geolocation-service';

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 250;

interface SuggestionsState {
  status: 'idle' | 'loading' | 'done' | 'error';
  places: Place[];
}

const IDLE: SuggestionsState = { status: 'idle', places: [] };

// Champ de saisie d'un lieu avec suggestions (géocodage Digitransit) ; liaison [(place)]
@Component({
  selector: 'app-place-autocomplete',
  templateUrl: './place-autocomplete.html',
  host: { class: 'd-block position-relative' },
})
export class PlaceAutocomplete {
  private readonly geocoding = inject(GeocodingService);
  private readonly geo = inject(GeolocationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  readonly placeholder = input('Address, stop or place');
  // Propose « My position » en tête de liste
  readonly allowCurrentPosition = input(false);

  // Lieu choisi : null tant que l'utilisateur n'a pas sélectionné de suggestion
  readonly place = model<Place | null>(null);

  // Texte du champ : suit le lieu choisi (ex. après une inversion départ / arrivée) mais reste modifiable
  protected readonly text = linkedSignal(() => this.place()?.label ?? '');
  protected readonly open = signal(false);
  protected readonly activeIndex = signal(-1);

  private readonly typed$ = new Subject<string>();

  protected readonly state = toSignal(
    this.typed$.pipe(
      map((value) => value.trim()),
      debounceTime(DEBOUNCE_MS),
      distinctUntilChanged(),
      switchMap((text) => (text.length < MIN_QUERY_LENGTH ? of(IDLE) : this.search(text)))
    ),
    { initialValue: IDLE }
  );

  protected readonly options = computed<Place[]>(() => [
    ...(this.allowCurrentPosition() ? [this.currentPositionOption()] : []),
    ...this.state().places,
  ]);

  protected readonly listboxId = computed(() => `${this.inputId()}-listbox`);

  onInput(value: string): void {
    // Le lieu précédent n'est plus valable dès que l'on modifie le texte
    this.place.set(null);
    this.text.set(value);
    this.open.set(true);
    this.activeIndex.set(-1);
    this.typed$.next(value);
  }

  onKeydown(event: KeyboardEvent): void {
    const count = this.options().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open.set(true);
        this.activeIndex.update((i) => (count ? (i + 1) % count : -1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.activeIndex.update((i) => (count ? (i - 1 + count) % count : -1));
        break;
      case 'Enter': {
        const option = this.options()[this.activeIndex()];
        if (this.open() && option) {
          event.preventDefault();
          this.select(option);
        }
        break;
      }
      case 'Escape':
        this.close();
        break;
    }
  }

  select(option: Place): void {
    this.close();
    if (option.kind !== 'position') {
      this.place.set(option);
      return;
    }
    // « My position » : position déjà connue, sinon on la demande (GPS ou repli sur le centre)
    const known = this.geo.position();
    if (known) {
      this.place.set(this.asPositionPlace(known));
    } else {
      this.geo
        .locate()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((position) => this.place.set(this.asPositionPlace(position)));
    }
  }

  close(): void {
    this.open.set(false);
    this.activeIndex.set(-1);
  }

  protected optionId(index: number): string {
    return `${this.inputId()}-option-${index}`;
  }

  private currentPositionOption(): Place {
    const position = this.geo.position();
    return {
      lat: position?.lat ?? 0,
      lon: position?.lon ?? 0,
      label: 'My position',
      detail: position?.label,
      kind: 'position',
    };
  }

  private asPositionPlace(position: { lat: number; lon: number; label: string }): Place {
    return { lat: position.lat, lon: position.lon, label: 'My position', detail: position.label, kind: 'position' };
  }

  private search(text: string): Observable<SuggestionsState> {
    // Les lieux proches de l'utilisateur remontent en premier
    return this.geocoding.autocomplete(text, this.geo.position() ?? undefined).pipe(
      map((places): SuggestionsState => ({ status: 'done', places })),
      catchError(() => of<SuggestionsState>({ status: 'error', places: [] })),
      startWith<SuggestionsState>({ status: 'loading', places: [] })
    );
  }
}
