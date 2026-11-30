import { AfterViewInit, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MapService } from './shared/services/map-service';
import { FavoritesService } from './core/services/favorites-service';
import { StopPopup } from './features/map/stop-popup/stop-popup';
import { FavoritesPanel } from './features/map/favorites-panel/favorites-panel';
import { ToastContainer } from './core/layout/toast-container/toast-container';

@Component({
  imports: [RouterOutlet, StopPopup, FavoritesPanel, ToastContainer],
  providers: [MapService],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App implements AfterViewInit {
  protected readonly mapService = inject(MapService);
  protected readonly favorites = inject(FavoritesService);

  ngAfterViewInit(): void {
    this.mapService.displayMap('map');
  }
}
