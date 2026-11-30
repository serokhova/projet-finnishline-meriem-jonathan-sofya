import { Routes } from '@angular/router';
import { lineResolver } from './features/lines/line-resolver';

// Toutes les pages sont chargées à la demande (lazy loading) dans la barre latérale
export const routes: Routes = [
  {
    path: '',
    title: 'Finnish Line',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'nearby',
    title: 'Nearby stops · Finnish Line',
    loadComponent: () => import('./features/nearby/nearby-stops').then((m) => m.NearbyStops),
  },
  {
    path: 'stops',
    title: 'Stops · Finnish Line',
    loadComponent: () => import('./features/stops/stop-search/stop-search').then((m) => m.StopSearch),
  },
  {
    path: 'stops/:id',
    title: 'Stop · Finnish Line',
    loadComponent: () => import('./features/stops/stop-overview/stop-overview').then((m) => m.StopOverview),
  },
  {
    path: 'stops/:id/schedule',
    title: 'Full schedule · Finnish Line',
    loadComponent: () =>
      import('./features/stops/stop-departures/stop-departures').then((m) => m.StopDepartures),
  },
  {
    path: 'lines',
    title: 'Lines · Finnish Line',
    loadComponent: () => import('./features/lines/line-search/line-search').then((m) => m.LineSearch),
  },
  {
    path: 'lines/:id',
    title: 'Line · Finnish Line',
    resolve: { line: lineResolver },
    loadComponent: () => import('./features/lines/line-detail/line-detail').then((m) => m.LineDetail),
  },
  {
    path: 'planner',
    title: 'Journey planner · Finnish Line',
    loadComponent: () => import('./features/planner/planner').then((m) => m.Planner),
  },
  {
    path: 'alerts',
    title: 'Traffic alerts · Finnish Line',
    loadComponent: () => import('./features/alerts/alerts').then((m) => m.Alerts),
  },
  {
    path: 'favorites',
    title: 'Favorites · Finnish Line',
    loadComponent: () => import('./features/favorites/favorites').then((m) => m.Favorites),
  },
  {
    path: '**',
    title: 'Page not found · Finnish Line',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
