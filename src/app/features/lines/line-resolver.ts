import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { LineWithPatterns } from '../../core/models/line';
import { LinesService } from '../../core/services/lines-service';

// Charge la ligne avant d'afficher la page
// ligne inconnue → page 404, erreur API → retour à la recherche
export const lineResolver: ResolveFn<LineWithPatterns> = (route) => {
  const router = inject(Router);

  return inject(LinesService)
    .getLine(route.paramMap.get('id') ?? '')
    .pipe(
      map((line) => line ?? new RedirectCommand(router.parseUrl('/not-found'), { skipLocationChange: true })),
      catchError(() => of(new RedirectCommand(router.parseUrl('/lines'))))
    );
};
