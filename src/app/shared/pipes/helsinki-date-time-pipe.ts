import { Pipe, PipeTransform } from '@angular/core';
import { formatHelsinkiDateTime } from '../utils/helsinki-time';

// Jour et heure d'Helsinki : {{ date | helsinkiDateTime }} → « Tue 1 Dec, 00:00 »
@Pipe({ name: 'helsinkiDateTime' })
export class HelsinkiDateTimePipe implements PipeTransform {
  transform(value: number | string | Date | null | undefined): string {
    return value == null ? '' : formatHelsinkiDateTime(value);
  }
}
