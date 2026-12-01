import { Component, computed, input } from '@angular/core';
import { modeColor, modeIcon, modeLabel } from '../../constants/transport-modes';

@Component({
  selector: 'app-mode-badge',
  templateUrl: './mode-badge.html',
  styleUrl: './mode-badge.scss',
  host: {
    '[style.background-color]': 'color()',
    '[attr.title]': 'label()',
  },
})
export class ModeBadge {
  readonly mode = input<string>();
  readonly line = input<string>();

  protected readonly color = computed(() => modeColor(this.mode()));
  protected readonly icon = computed(() => modeIcon(this.mode()));
  protected readonly label = computed(() => modeLabel(this.mode()));
}
