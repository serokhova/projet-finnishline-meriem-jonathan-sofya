// La clé d'API n'est pas versionnée : elle vient de .env, via le fichier généré par scripts/set-env.mjs
import { DIGITRANSIT_SUBSCRIPTION_KEY } from './env.generated';

export const environment = {
  production: false,
  digitransitSubscriptionKey: DIGITRANSIT_SUBSCRIPTION_KEY,
  digitransitApiUrl: 'https://api.digitransit.fi/routing/v2/hsl/gtfs/v1'
};
