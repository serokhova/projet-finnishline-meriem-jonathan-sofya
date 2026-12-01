import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';

const DIGITRANSIT_API_HOST = 'https://api.digitransit.fi/';

// Clé ajoutée uniquement aux requêtes vers api.digitransit.fi
export const digitransitKeyInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(DIGITRANSIT_API_HOST)) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: { 'digitransit-subscription-key': environment.digitransitSubscriptionKey },
    })
  );
};
