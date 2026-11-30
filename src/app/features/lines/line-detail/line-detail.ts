import { Component, computed, DestroyRef, effect, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LinePattern, LineWithPatterns } from '../../../core/models/line';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';
import { FavoritesService } from '../../../core/services/favorites-service';
import { PageTitleService } from '../../../core/services/page-title-service';
import { MapService } from '../../../shared/services/map-service';
import { modeColor } from '../../../shared/constants/transport-modes';

@Component({
  selector: 'app-line-detail',
  imports: [RouterLink, ModeBadge],
  templateUrl: './line-detail.html',
})
export class LineDetail {
  private readonly mapService = inject(MapService);
  private readonly favorites = inject(FavoritesService);
  private readonly pageTitle = inject(PageTitleService);

  readonly line = input.required<LineWithPatterns>();

  // Itinéraire principal de chaque sens
  protected readonly directions = computed(() => {
    const byDirection = new Map<number, LinePattern>();
    for (const pattern of this.line().patterns) {
      if (!byDirection.has(pattern.directionId)) {
        byDirection.set(pattern.directionId, pattern);
      }
    }
    return [...byDirection.values()];
  });

  // Sens choisi (aller / retour)
  protected readonly directionId = linkedSignal(() => this.directions()[0]?.directionId);

  protected readonly selectedPattern = computed(() =>
    this.directions().find((pattern) => pattern.directionId === this.directionId())
  );

  protected readonly isFavorite = computed(() => this.favorites.lines.has(this.line().gtfsId));

  constructor() {
    // Onglet : « Bus 55 — Finnish Line », « Metro M1 — Finnish Line »…
    effect(() => this.pageTitle.setPageTitle(this.pageTitle.forLine(this.line())));
    // Le parcours du sens choisi est dessiné sur la carte, puis effacé en quittant la page
    effect(() => {
      const pattern = this.selectedPattern();
      if (pattern) {
        this.mapService.showLine(pattern.geometry, pattern.stops, modeColor(this.line().mode));
      } else {
        this.mapService.clearRoute();
      }
    });
    inject(DestroyRef).onDestroy(() => this.mapService.clearRoute());
  }

  // Seul le résumé de la ligne est mémorisé, pas ses itinéraires
  toggleFavorite(): void {
    const { gtfsId, shortName, longName, mode } = this.line();
    this.favorites.lines.toggle({ gtfsId, shortName, longName, mode });
  }
}
