import { LatLon } from './lat-lon';

export type PlaceKind = 'position' | 'stop' | 'address' | 'venue' | 'area';

export interface Place extends LatLon {
  label: string;
  detail?: string;
  kind?: PlaceKind;
}
