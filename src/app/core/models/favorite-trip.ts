import { Place } from './place';

// Trajet favori : un couple départ / arrivée à relancer dans le calculateur d'itinéraire
export interface FavoriteTrip {
  id: string;
  origin: Place;
  destination: Place;
}
