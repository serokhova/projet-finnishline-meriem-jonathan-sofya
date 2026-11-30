import { Routes } from '@angular/router';
import { lineResolver } from './features/lines/line-resolver';

// `title` : début du titre de l'onglet, complété par « — Finnish Line » (AppTitleStrategy).
// Les pages d'un arrêt ou d'une ligne le remplacent par son nom une fois chargé (PageTitleService).
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'nearby',
    title: 'Nearby stops',
    loadComponent: () => import('./features/nearby/nearby-stops').then((m) => m.NearbyStops),
  },
  {
    path: 'stops',
    title: 'Stops',
    loadComponent: () => import('./features/stops/stop-search/stop-search').then((m) => m.StopSearch),
  },
  {
    path: 'stops/:id',
    title: 'Stop',
    loadComponent: () => import('./features/stops/stop-overview/stop-overview').then((m) => m.StopOverview),
  },
  {
    path: 'stops/:id/schedule',
    title: 'Full schedule',
    loadComponent: () =>
      import('./features/stops/stop-departures/stop-departures').then((m) => m.StopDepartures),
  },
  {
    path: 'lines',
    title: 'Lines',
    loadComponent: () => import('./features/lines/line-search/line-search').then((m) => m.LineSearch),
  },
  {
    path: 'lines/:id',
    title: 'Line',
    resolve: { line: lineResolver },
    loadComponent: () => import('./features/lines/line-detail/line-detail').then((m) => m.LineDetail),
  },
  {
    path: 'planner',
    title: 'Journey planner',
    loadComponent: () => import('./features/planner/planner').then((m) => m.Planner),
  },
  {
    path: 'alerts',
    title: 'Traffic alerts',
    loadComponent: () => import('./features/alerts/alerts').then((m) => m.Alerts),
  },
  {
    path: 'favorites',
    title: 'Favorites',
    loadComponent: () => import('./features/favorites/favorites').then((m) => m.Favorites),
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
