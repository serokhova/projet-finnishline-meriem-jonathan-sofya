import { inject, Service } from '@angular/core';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { PageTitleService } from './page-title-service';

// Transmet le `title` des routes à PageTitleService, qui compose le titre de l'onglet
@Service()
export class AppTitleStrategy extends TitleStrategy {
  private readonly pageTitle = inject(PageTitleService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.pageTitle.setRouteTitle(this.buildTitle(snapshot));
  }
}
