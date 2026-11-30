import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FavoritesService } from '../../core/services/favorites-service';
import { ModeBadge } from '../../shared/components/mode-badge/mode-badge';

// Favoris de la session : arrêts, lignes et trajets, chacun menant à sa page
@Component({
  selector: 'app-favorites',
  imports: [RouterLink, ModeBadge],
  templateUrl: './favorites.html',
})
export class Favorites {
  protected readonly favorites = inject(FavoritesService);
}
