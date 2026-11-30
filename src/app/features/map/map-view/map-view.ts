import { AfterViewInit, Component, inject } from '@angular/core';
import { MapService } from '../../../shared/services/map-service';
import { FavoritesService } from '../../../core/services/favorites-service';
import { StopPopup } from '../stop-popup/stop-popup';

// Carte persistante de l'application. Le MapService est fourni par le composant parent (App),
// les pages routées dans la barre latérale partagent donc la même instance de carte.
@Component({
  selector: 'app-map-view',
  imports: [StopPopup],
  templateUrl: './map-view.html',
  styleUrl: './map-view.scss',
})
export class MapView implements AfterViewInit {
  protected readonly mapService = inject(MapService);
  protected readonly favorites = inject(FavoritesService);

  ngAfterViewInit(): void {
    this.mapService.displayMap('map');
  }
}
