import { Routes } from '@angular/router';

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
    title: 'Departures · Finnish Line',
    loadComponent: () =>
      import('./features/stops/stop-departures/stop-departures').then((m) => m.StopDepartures),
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
