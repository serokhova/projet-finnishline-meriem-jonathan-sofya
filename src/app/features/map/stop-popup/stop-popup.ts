import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Stop } from '../../../core/models/stop';
import { ModeBadge } from '../../../shared/components/mode-badge/mode-badge';

// Popup d'un arrêt cliqué sur la carte : mode et nom, puis accès aux départs (barre latérale) et aux favoris
@Component({
  selector: 'app-stop-popup',
  imports: [RouterLink, ModeBadge],
  templateUrl: './stop-popup.html',
  styleUrl: './stop-popup.scss',
})
export class StopPopup {
  readonly stop = input.required<Stop>();
  readonly isFavorite = input(false);
  readonly closed = output<void>();
  readonly favoriteToggled = output<void>();
}
