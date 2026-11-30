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
