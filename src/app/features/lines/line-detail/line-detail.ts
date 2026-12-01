import { Component, computed, DestroyRef, effect, inject, input, linkedSignal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { LinePattern, LineWithPatterns } from '../../../core/models/line';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';
import { FavoritesService } from '../../../core/services/favorites-service';
import { PageTitleService } from '../../../core/services/page-title-service';
import { VehiclesService } from '../../../core/services/vehicles-service';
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
  private readonly vehiclesService = inject(VehiclesService);

  readonly line = input.required<LineWithPatterns>();

  protected readonly directions = computed(() => {
    const byDirection = new Map<number, LinePattern>();
    for (const pattern of this.line().patterns) {
      if (!byDirection.has(pattern.directionId)) {
        byDirection.set(pattern.directionId, pattern);
      }
    }
    return [...byDirection.values()];
  });

  protected readonly directionId = linkedSignal(() => this.directions()[0]?.directionId);

  protected readonly selectedPattern = computed(() =>
    this.directions().find((pattern) => pattern.directionId === this.directionId())
  );

  private readonly liveTarget = computed(
    () => {
      const directionId = this.directionId();
      return directionId === undefined ? null : { lineId: this.line().gtfsId, directionId };
    },
    { equal: (a, b) => a?.lineId === b?.lineId && a?.directionId === b?.directionId }
  );

  protected readonly vehicles = toSignal(
    toObservable(this.liveTarget).pipe(
      switchMap((target) =>
        target
          ? this.vehiclesService.watchLine(target.lineId, target.directionId).pipe(
              startWith([]),
              catchError(() => of([]))
            )
          : of([])
      )
    ),
    { initialValue: [] }
  );

  protected readonly isFavorite = computed(() => this.favorites.lines.has(this.line().gtfsId));

  constructor() {
    effect(() => this.pageTitle.setPageTitle(this.pageTitle.forLine(this.line())));
    effect(() => {
      const pattern = this.selectedPattern();
      if (pattern) {
        this.mapService.showLine(pattern.geometry, pattern.stops, modeColor(this.line().mode));
      } else {
        this.mapService.clearRoute();
      }
    });
    effect(() => this.mapService.showVehicles(this.vehicles(), this.line().mode));
    inject(DestroyRef).onDestroy(() => {
      this.mapService.clearRoute();
      this.mapService.clearVehicles();
    });
  }

  // Résumé seulement : les itinéraires sont trop volumineux pour le stockage
  toggleFavorite(): void {
    const { gtfsId, shortName, longName, mode } = this.line();
    this.favorites.lines.toggle({ gtfsId, shortName, longName, mode });
  }
}
