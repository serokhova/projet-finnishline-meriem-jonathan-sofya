// Prochain passage d'un véhicule à un arrêt (horaires en secondes Unix)
export interface Departure {
  tripId: string;
  line: string;
  mode: string;
  headsign: string;
  departureTime: number;
  scheduledTime: number;
  delaySeconds: number;
  realtime: boolean;
  canceled: boolean;
}
