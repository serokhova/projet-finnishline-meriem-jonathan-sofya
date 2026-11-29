import { AfterViewInit, Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Map } from './services/map';
import { Favorites } from './services/favorites';
import { StopPopup } from './components/stop-popup/stop-popup';
import { FavoritesPanel } from './components/favorites-panel/favorites-panel';

@Component({
  imports: [RouterOutlet, StopPopup, FavoritesPanel],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App implements AfterViewInit {
  protected readonly title = signal('projet-finnishline-meriem-sofya');
  protected readonly mapService = inject(Map);
  protected readonly favorites = inject(Favorites);

  ngAfterViewInit(): void {
    this.mapService.displayMap('map');
  }
}
