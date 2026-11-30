import { effect, inject, Service, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Line, LineSummary } from '../models/line';
import { Stop } from '../models/stop';
import { modeLabel } from '../../shared/constants/transport-modes';

export const APP_NAME = 'Finnish Line';

// Titre de l'onglet : « <élément affiché> — Finnish Line ».
// Trois niveaux, du plus général au plus précis : le titre de la route (« Stops »), celui fixé par la page
// une fois ses données chargées (« Kamppi · H1241 », « Bus 55 »), puis l'arrêt sélectionné sur la carte.
@Service()
export class PageTitleService {
  private readonly title = inject(Title);

  private readonly routeTitle = signal<string | undefined>(undefined);
  private readonly pageTitle = signal<string | null>(null);
  private readonly mapTitle = signal<string | null>(null);

  constructor() {
    effect(() => {
      const part = this.mapTitle() ?? this.pageTitle() ?? this.routeTitle();
      this.title.setTitle(part ? `${part} — ${APP_NAME}` : APP_NAME);
    });
  }

  // Appelé à chaque navigation (AppTitleStrategy) : le titre précis de la page précédente ne vaut plus
  setRouteTitle(title: string | undefined): void {
    this.routeTitle.set(title);
    this.pageTitle.set(null);
  }

  setPageTitle(title: string | null): void {
    this.pageTitle.set(title);
  }

  setMapTitle(title: string | null): void {
    this.mapTitle.set(title);
  }

  // « Kamppi · H1241 » ; une gare n'a pas de code, son nom suffit
  forStop(stop: Stop): string {
    return stop.code ? `${stop.name} · ${stop.code}` : stop.name;
  }

  // « Bus 55 », « Tram 7 », « Metro M1 »
  forLine(line: LineSummary | Line): string {
    return `${modeLabel(line.mode)} ${line.shortName}`;
  }
}
