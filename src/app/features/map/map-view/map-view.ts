import { AfterViewInit, Component, effect, inject } from '@angular/core';
import { MapService } from '../../../shared/services/map-service';
import { FavoritesService } from '../../../core/services/favorites-service';
import { GeolocationService } from '../../../core/services/geolocation-service';
import { PageTitleService } from '../../../core/services/page-title-service';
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
  private readonly pageTitle = inject(PageTitleService);

  constructor() {
    // Arrêt ouvert dans la popup : son nom dans l'onglet, puis retour au titre de la page à la fermeture
    effect(() => {
      const stop = this.mapService.selectedStop();
      this.pageTitle.setMapTitle(stop ? this.pageTitle.forStop(stop) : null);
    });
    effect(() => this.mapService.showUserPosition(this.geo.position()));
  }

  ngAfterViewInit(): void {
    this.mapService.displayMap('map');
  }
}
