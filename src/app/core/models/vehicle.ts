export interface Vehicle {
  id: string;
  line: string;
  lat: number;
  lon: number;
  // Degrés (0 = nord), null à l'arrêt
  heading: number | null;
  // Secondes, positif = en retard
  delaySeconds: number;
  updatedAt: number;
}
