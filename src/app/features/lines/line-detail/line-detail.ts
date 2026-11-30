import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LinePattern, LineWithPatterns } from '../../../core/models/line';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';

@Component({
  selector: 'app-line-detail',
  imports: [RouterLink, ModeBadge],
  templateUrl: './line-detail.html',
})
export class LineDetail {
  // Fournie par lineResolver (liaison des données de route aux inputs)
  readonly line = input.required<LineWithPatterns>();

  // Itinéraire principal de chaque sens : le premier pattern de chaque directionId
  protected readonly directions = computed(() => {
    const byDirection = new Map<number, LinePattern>();
    for (const pattern of this.line().patterns) {
      if (!byDirection.has(pattern.directionId)) {
        byDirection.set(pattern.directionId, pattern);
      }
    }
    return [...byDirection.values()];
  });

  protected readonly mainPattern = computed(() => this.directions()[0]);
}
