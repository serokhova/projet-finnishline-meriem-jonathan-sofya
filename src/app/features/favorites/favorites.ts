import { Component, inject } from '@angular/core';
import { FavoritesService } from '../../core/services/favorites-service';
import { FavoritesPanel } from './favorites-panel/favorites-panel';

@Component({
  selector: 'app-favorites',
  imports: [FavoritesPanel],
  templateUrl: './favorites.html',
})
export class Favorites {
  protected readonly favorites = inject(FavoritesService);
}
