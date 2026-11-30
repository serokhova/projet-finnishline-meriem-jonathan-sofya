import { Pipe, PipeTransform } from '@angular/core';
import { formatHelsinkiTime } from '../utils/helsinki-time';

const COUNTDOWN_LIMIT_MIN = 15;

@Pipe({ name: 'departureTime' })
export class DepartureTimePipe implements PipeTransform {
  transform(epochSeconds: number | null | undefined, nowMs: number = Date.now()): string {
    if (epochSeconds == null) return '';

    const departureMs = epochSeconds * 1000;
    const minutes = Math.floor((departureMs - nowMs) / 60_000);

    if (minutes <= 0) return 'Now';
    if (minutes < COUNTDOWN_LIMIT_MIN) return `${minutes} min`;
    return formatHelsinkiTime(departureMs);
  }
}
