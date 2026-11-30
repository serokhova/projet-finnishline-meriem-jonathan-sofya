import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { Place } from '../../core/models/place';
import { GeolocationService } from '../../core/services/geolocation-service';
import { PlaceAutocomplete } from '../../shared/components/place-autocomplete/place-autocomplete';
import { MapService } from '../../shared/services/map-service';

@Component({
  selector: 'app-planner',
  imports: [PlaceAutocomplete],
  templateUrl: './planner.html',
})
export class Planner {
  private readonly mapService = inject(MapService);
  private readonly geo = inject(GeolocationService);

  // Départ : la position de l'utilisateur si elle est déjà connue
  protected readonly origin = signal<Place | null>(this.currentPosition());
  protected readonly destination = signal<Place | null>(null);

  constructor() {
    // Les points choisis s'affichent sur la carte (A et B), puis sont retirés en quittant la page
    effect(() => this.mapService.showEndpoints(this.origin(), this.destination()));
    inject(DestroyRef).onDestroy(() => this.mapService.showEndpoints(null, null));
  }

  swap(): void {
    const origin = this.origin();
    this.origin.set(this.destination());
    this.destination.set(origin);
  }

  private currentPosition(): Place | null {
    const position = this.geo.position();
    return position
      ? { lat: position.lat, lon: position.lon, label: 'My position', detail: position.label, kind: 'position' }
      : null;
  }
}
