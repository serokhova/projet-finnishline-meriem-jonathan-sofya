import { LatLon } from './lat-lon';

// Origine des lieux : position de l'utilisateur, arrêt / gare, adresse ou lieu nommé
export type PlaceKind = 'position' | 'stop' | 'address' | 'venue' | 'area';

// Lieu nommé avec ses coordonnées (point de départ ou d'arrivée d'un trajet, position choisie…)
export interface Place extends LatLon {
  label: string;
  // Précision affichée sous le nom (ex. « Salomonkatu 8, Helsinki »)
  detail?: string;
  kind?: PlaceKind;
}
