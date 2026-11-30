import { AfterViewInit, Component, effect, inject } from '@angular/core';
import { MapService } from '../../../shared/services/map-service';
import { FavoritesService } from '../../../core/services/favorites-service';
import { GeolocationService } from '../../../core/services/geolocation-service';
import { StopHoverCard } from '../stop-hover-card/stop-hover-card';
import { StopPopup } from '../stop-popup/stop-popup';

@Component({
  selector: 'app-map-view',
  imports: [StopPopup, StopHoverCard],
  templateUrl: './map-view.html',
  styleUrl: './map-view.scss',
})
export class MapView implements AfterViewInit {
  protected readonly mapService = inject(MapService);
  protected readonly favorites = inject(FavoritesService);
  private readonly geo = inject(GeolocationService);

  constructor() {
    effect(() => this.mapService.showUserPosition(this.geo.position()));
  }

  ngAfterViewInit(): void {
    this.mapService.displayMap('map');
  }
}
