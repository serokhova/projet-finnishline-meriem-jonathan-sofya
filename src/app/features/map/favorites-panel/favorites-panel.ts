import { Component, Input, output } from '@angular/core';
import { Stop } from '../../../core/models/stop';

@Component({
  selector: 'app-favorites-panel',
  templateUrl: './favorites-panel.html',
  styleUrl: './favorites-panel.scss',
})
export class FavoritesPanel {
  @Input({ required: true }) stops!: Stop[];
  readonly removed = output<string>();
}
