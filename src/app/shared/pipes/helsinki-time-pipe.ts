import { Pipe, PipeTransform } from '@angular/core';
import { formatHelsinkiTime } from '../utils/helsinki-time';

// Heure d'Helsinki : {{ date | helsinkiTime }} → « 14:32 », {{ date | helsinkiTime: true }} → « 14:32:07 »
@Pipe({ name: 'helsinkiTime' })
export class HelsinkiTimePipe implements PipeTransform {
  transform(value: number | string | Date | null | undefined, withSeconds = false): string {
    return value == null ? '' : formatHelsinkiTime(value, withSeconds);
  }
}
