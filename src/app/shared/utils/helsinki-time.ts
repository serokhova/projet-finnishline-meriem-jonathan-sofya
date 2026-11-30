// Toutes les heures de l'application sont affichées à l'heure d'Helsinki, quel que soit
// le fuseau de l'utilisateur (DatePipe ne gère pas les fuseaux IANA comme 'Europe/Helsinki').
const TIME_ZONE = 'Europe/Helsinki';

const HOURS_MINUTES = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TIME_ZONE,
});

const HOURS_MINUTES_SECONDS = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: TIME_ZONE,
});

export function formatHelsinkiTime(date: number | string | Date, withSeconds = false): string {
  return (withSeconds ? HOURS_MINUTES_SECONDS : HOURS_MINUTES).format(new Date(date));
}

const DAY_HOURS_MINUTES = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TIME_ZONE,
});

// « Tue 1 Dec, 00:00 »
export function formatHelsinkiDateTime(date: number | string | Date): string {
  return DAY_HOURS_MINUTES.format(new Date(date));
}
