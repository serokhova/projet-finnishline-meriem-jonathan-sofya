import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription } from 'rxjs';
import { GeolocationService, HELSINKI_PLACES } from '../../../core/services/geolocation-service';
import { MapService } from '../../services/map-service';

const FALLBACK_NOTICES = {
  'outside-area': 'You are outside the HSL area, so Helsinki city centre is used instead.',
  denied: 'Location access was refused, so Helsinki city centre is used instead.',
  unavailable: 'Your location could not be determined, so Helsinki city centre is used instead.',
} as const;

// Choix de la position de l'utilisateur : GPS, lieu prédéfini ou clic sur la carte
@Component({
  selector: 'app-position-picker',
  templateUrl: './position-picker.html',
})
export class PositionPicker {
  protected readonly geo = inject(GeolocationService);
  private readonly mapService = inject(MapService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly places = HELSINKI_PLACES;
  protected readonly picking = signal(false);
  private pickSubscription?: Subscription;

  protected readonly notice = computed(() => {
    const reason = this.geo.position()?.fallbackReason;
    return reason ? FALLBACK_NOTICES[reason] : null;
  });

  // Valeur affichée dans la liste déroulante : le lieu choisi, sinon l'option vide
  protected readonly selectedPlace = computed(() => {
    const position = this.geo.position();
    return position?.source === 'manual' && this.places.some((place) => place.label === position.label)
      ? position.label
      : '';
  });

  locate(): void {
    this.stopPicking();
    this.geo.locate().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  choosePlace(label: string): void {
    const place = this.places.find((p) => p.label === label);
    if (place) {
      this.stopPicking();
      this.geo.setManual(place);
    }
  }

  togglePicking(): void {
    if (this.picking()) {
      this.stopPicking();
      return;
    }

    this.picking.set(true);
    this.pickSubscription = this.mapService
      .pickLocation()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.picking.set(false))
      )
      .subscribe((point) => this.geo.setManual({ ...point, label: 'Point chosen on the map' }));
  }

  private stopPicking(): void {
    this.pickSubscription?.unsubscribe();
  }
}
