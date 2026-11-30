import { Component, Input, output } from '@angular/core';
import { Stop } from '../../../core/models/stop';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';

@Component({
  selector: 'app-stop-popup',
  imports: [ModeBadge],
  templateUrl: './stop-popup.html',
  styleUrl: './stop-popup.scss',
})
export class StopPopup {
  @Input({ required: true }) stop!: Stop;
  @Input() isFavorite = false;
  readonly closed = output<void>();
  readonly favoriteToggled = output<void>();
}
