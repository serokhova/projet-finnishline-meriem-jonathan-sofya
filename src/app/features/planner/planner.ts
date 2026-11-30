import { Component, computed, DestroyRef, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { Itinerary, Leg } from '../../core/models/itinerary';
import { Place } from '../../core/models/place';
import { FavoritesService } from '../../core/services/favorites-service';
import { GeolocationService } from '../../core/services/geolocation-service';
import { PlannerService } from '../../core/services/planner-service';
import { ModeBadge } from '../../shared/components/mode-badge/mode-badge';
import { PlaceAutocomplete } from '../../shared/components/place-autocomplete/place-autocomplete';
import { DurationPipe } from '../../shared/pipes/duration-pipe';
import { HelsinkiTimePipe } from '../../shared/pipes/helsinki-time-pipe';
import { MapService } from '../../shared/services/map-service';
import { formatHelsinkiTime } from '../../shared/utils/helsinki-time';

// Au-delà, l'heure de départ est affichée plutôt qu'un compte à rebours (comme le pipe departureTime)
const COUNTDOWN_LIMIT_MIN = 15;
// En dessous d'une minute, le retard n'est pas signalé (comme sur le tableau des départs)
const DELAY_THRESHOLD_S = 60;

interface PlanState {
  status: 'idle' | 'loading' | 'done' | 'error';
  itineraries: Itinerary[];
  searchedAt: number;
}

const IDLE: PlanState = { status: 'idle', itineraries: [], searchedAt: 0 };

@Component({
  selector: 'app-planner',
  imports: [RouterLink, DecimalPipe, PlaceAutocomplete, ModeBadge, DurationPipe, HelsinkiTimePipe],
  templateUrl: './planner.html',
})
export class Planner {
  private readonly mapService = inject(MapService);
  private readonly geo = inject(GeolocationService);
  private readonly plannerService = inject(PlannerService);
  protected readonly favorites = inject(FavoritesService);

  // Paramètre ?trip= : trajet favori à relancer (depuis la page des favoris)
  readonly trip = input<string>();

  protected readonly delayThreshold = DELAY_THRESHOLD_S;

  // Départ : la position de l'utilisateur si elle est déjà connue
  protected readonly origin = signal<Place | null>(this.currentPosition());
  protected readonly destination = signal<Place | null>(null);

  protected readonly isTripFavorite = computed(() => {
    const origin = this.origin();
    const destination = this.destination();
    return !!origin && !!destination && this.favorites.trips.has(this.favorites.tripId(origin, destination));
  });

  // « Search again » : relance la recherche avec l'heure actuelle
  private readonly refresh$ = new Subject<void>();

  // Nouvelle recherche dès que départ et arrivée sont choisis ; switchMap annule la recherche précédente
  protected readonly state = toSignal(
    combineLatest([toObservable(this.origin), toObservable(this.destination), this.refresh$.pipe(startWith(undefined))]).pipe(
      switchMap(([origin, destination]) => (origin && destination ? this.search(origin, destination) : of(IDLE)))
    ),
    { initialValue: IDLE }
  );

  // Option affichée en détail et sur la carte ; revient à la première à chaque nouvelle recherche
  protected readonly selectedIndex = linkedSignal<number>(() => (this.state().itineraries.length ? 0 : -1));
  protected readonly selected = computed(() => this.state().itineraries[this.selectedIndex()]);

  constructor() {
    effect(() => {
      const id = this.trip();
      const saved = id ? untracked(() => this.favorites.trips.find(id)) : undefined;
      if (saved) {
        this.origin.set(this.withCurrentPosition(saved.origin));
        this.destination.set(this.withCurrentPosition(saved.destination));
      }
    });
    // Les points choisis s'affichent sur la carte (A et B), puis le trajet sélectionné
    effect(() => this.mapService.showEndpoints(this.origin(), this.destination()));
    effect(() => {
      const itinerary = this.selected();
      if (itinerary) {
        this.mapService.showItinerary(itinerary.legs);
      } else {
        this.mapService.clearRoute();
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.mapService.showEndpoints(null, null);
      this.mapService.clearRoute();
    });
  }

  swap(): void {
    const origin = this.origin();
    this.origin.set(this.destination());
    this.destination.set(origin);
  }

  toggleTripFavorite(): void {
    const origin = this.origin();
    const destination = this.destination();
    if (origin && destination) {
      this.favorites.toggleTrip(origin, destination);
    }
  }

  searchAgain(): void {
    this.refresh$.next();
  }

  // Première étape à bord d'un véhicule : c'est elle qui fixe l'heure à laquelle il faut être à l'arrêt
  protected firstRide(itinerary: Itinerary): Leg | undefined {
    return itinerary.legs.find((leg) => leg.mode !== 'WALK');
  }

  // « now », « in 4 min » ou « at 13:07 », par rapport à l'heure de la recherche
  protected boardingTime(ride: Leg): string {
    const minutes = Math.floor((ride.start - this.state().searchedAt) / 60_000);
    if (minutes <= 0) return 'now';
    if (minutes < COUNTDOWN_LIMIT_MIN) return `in ${minutes} min`;
    return `at ${formatHelsinkiTime(ride.start)}`;
  }

  private search(origin: Place, destination: Place): Observable<PlanState> {
    return this.plannerService.plan(origin, destination).pipe(
      map((itineraries): PlanState => ({ status: 'done', itineraries, searchedAt: Date.now() })),
      catchError(() => of<PlanState>({ status: 'error', itineraries: [], searchedAt: Date.now() })),
      startWith<PlanState>({ status: 'loading', itineraries: [], searchedAt: 0 })
    );
  }

  // « My position » enregistrée dans un favori : on reprend la position actuelle si elle est connue
  private withCurrentPosition(place: Place): Place {
    return place.kind === 'position' ? (this.currentPosition() ?? place) : place;
  }

  private currentPosition(): Place | null {
    const position = this.geo.position();
    return position
      ? { lat: position.lat, lon: position.lon, label: 'My position', detail: position.label, kind: 'position' }
      : null;
  }
}
