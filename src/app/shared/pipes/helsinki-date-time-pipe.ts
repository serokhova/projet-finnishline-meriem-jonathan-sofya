import { Pipe, PipeTransform } from '@angular/core';
import { formatHelsinkiDateTime } from '../utils/helsinki-time';

@Pipe({ name: 'helsinkiDateTime' })
export class HelsinkiDateTimePipe implements PipeTransform {
  transform(value: number | string | Date | null | undefined): string {
    return value == null ? '' : formatHelsinkiDateTime(value);
  }
}
