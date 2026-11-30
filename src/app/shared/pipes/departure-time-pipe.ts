import { Pipe, PipeTransform } from '@angular/core';

// Les horaires sont toujours affichés à l'heure d'Helsinki, quel que soit le fuseau de l'utilisateur
const HELSINKI_TIME = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Helsinki',
});

// Au-delà de ce délai, on affiche l'heure exacte plutôt qu'un compte à rebours
const COUNTDOWN_LIMIT_MIN = 15;

/**
 * Affiche un départ comme sur les panneaux HSL : « Now », « 4 min » ou « 14:32 ».
 * `epochSeconds` : instant du départ (secondes Unix, ex. serviceDay + realtimeDeparture).
 * `nowMs` : instant de référence, passé par le composant pour que le pipe reste pur
 * et soit recalculé à chaque rafraîchissement.
 */
@Pipe({ name: 'departureTime' })
export class DepartureTimePipe implements PipeTransform {
  transform(epochSeconds: number | null | undefined, nowMs: number = Date.now()): string {
    if (epochSeconds == null) return '';

    const departureMs = epochSeconds * 1000;
    const minutes = Math.floor((departureMs - nowMs) / 60_000);

    if (minutes <= 0) return 'Now';
    if (minutes < COUNTDOWN_LIMIT_MIN) return `${minutes} min`;
    return HELSINKI_TIME.format(departureMs);
  }
}
