import { effect, inject, Service, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Line, LineSummary } from '../models/line';
import { Stop } from '../models/stop';
import { modeLabel } from '../../shared/constants/transport-modes';

export const APP_NAME = 'Finnish Line';

// « <élément> — Finnish Line » ; priorité : arrêt de la carte > page > route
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

  forStop(stop: Stop): string {
    return stop.code ? `${stop.name} · ${stop.code}` : stop.name;
  }

  forLine(line: LineSummary | Line): string {
    return `${modeLabel(line.mode)} ${line.shortName}`;
  }
}
