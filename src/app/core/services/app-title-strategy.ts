import { inject, Service } from '@angular/core';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { PageTitleService } from './page-title-service';

// Remplace la stratégie par défaut d'Angular : le `title` des routes (« Stops ») est transmis à
// PageTitleService, qui compose le titre complet de l'onglet (« Stops — Finnish Line »).
@Service()
export class AppTitleStrategy extends TitleStrategy {
  private readonly pageTitle = inject(PageTitleService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.pageTitle.setRouteTitle(this.buildTitle(snapshot));
  }
}
