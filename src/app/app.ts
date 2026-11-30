import { AfterViewInit, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Map } from './shared/services/map';
import { Favorites } from './core/services/favorites';
import { StopPopup } from './features/map/stop-popup/stop-popup';
import { FavoritesPanel } from './features/map/favorites-panel/favorites-panel';

@Component({
  imports: [RouterOutlet, StopPopup, FavoritesPanel],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App implements AfterViewInit {
  protected readonly mapService = inject(Map);
  protected readonly favorites = inject(Favorites);

  ngAfterViewInit(): void {
    this.mapService.displayMap('map');
  }
}
