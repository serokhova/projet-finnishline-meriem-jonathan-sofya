import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { digitransitKeyInterceptor } from './core/interceptors/digitransit-key-interceptor';
import { errorInterceptor } from './core/interceptors/error-interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Les données résolues (ex. la ligne) arrivent directement dans les inputs des composants
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([digitransitKeyInterceptor, errorInterceptor]))
  ]
};
