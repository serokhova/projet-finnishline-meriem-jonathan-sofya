import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Stop } from '../../../core/models/stop';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';
import { modeLabel } from '../../../shared/constants/transport-modes';

@Component({
  selector: 'app-stop-popup',
  imports: [RouterLink, ModeBadge],
  templateUrl: './stop-popup.html',
  styleUrl: './stop-popup.scss',
})
export class StopPopup {
  readonly stop = input.required<Stop>();
  readonly isFavorite = input(false);
  readonly alsoHere = input<Stop[]>([]);
  readonly switched = output<Stop>();

  readonly closed = output<void>();
  readonly favoriteToggled = output<void>();

  protected readonly modeLabel = modeLabel;
}
