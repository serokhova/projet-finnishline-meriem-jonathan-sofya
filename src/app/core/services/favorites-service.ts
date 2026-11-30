import { computed, Service, Signal, signal, WritableSignal } from '@angular/core';
import { FavoriteTrip } from '../models/favorite-trip';
import { Line } from '../models/line';
import { Place } from '../models/place';
import { Stop } from '../models/stop';

const STORAGE_PREFIX = 'finnish-line.favorites.';

// Liste de favoris d'un type donné, conservée dans le sessionStorage :
// elle survit aux rechargements de la page mais disparaît à la fermeture de l'onglet (pas de compte utilisateur).
class FavoriteList<T> {
  private readonly _items: WritableSignal<T[]>;
  readonly items: Signal<T[]>;
  readonly count: Signal<number>;

  constructor(
    private readonly storageKey: string,
    private readonly idOf: (item: T) => string
  ) {
    this._items = signal(readStorage<T>(storageKey));
    this.items = this._items.asReadonly();
    this.count = computed(() => this._items().length);
  }

  has(id: string): boolean {
    return this._items().some((item) => this.idOf(item) === id);
  }

  toggle(item: T): void {
    const id = this.idOf(item);
    this.save(this.has(id) ? this._items().filter((i) => this.idOf(i) !== id) : [...this._items(), item]);
  }

  remove(id: string): void {
    this.save(this._items().filter((item) => this.idOf(item) !== id));
  }

  find(id: string): T | undefined {
    return this._items().find((item) => this.idOf(item) === id);
  }

  private save(items: T[]): void {
    this._items.set(items);
    writeStorage(this.storageKey, items);
  }
}

// Favoris de la session : arrêts, lignes et trajets
@Service()
export class FavoritesService {
  readonly stops = new FavoriteList<Stop>(STORAGE_PREFIX + 'stops', (stop) => stop.gtfsId);
  readonly lines = new FavoriteList<Line>(STORAGE_PREFIX + 'lines', (line) => line.gtfsId);
  readonly trips = new FavoriteList<FavoriteTrip>(STORAGE_PREFIX + 'trips', (trip) => trip.id);

  readonly isEmpty = computed(() => !this.stops.count() && !this.lines.count() && !this.trips.count());

  // Identifiant stable d'un trajet : coordonnées arrondies (~10 m) du départ et de l'arrivée
  tripId(origin: Place, destination: Place): string {
    const point = (place: Place) => `${place.lat.toFixed(4)},${place.lon.toFixed(4)}`;
    return `${point(origin)}>${point(destination)}`;
  }

  toggleTrip(origin: Place, destination: Place): void {
    this.trips.toggle({ id: this.tripId(origin, destination), origin, destination });
  }
}

// sessionStorage peut être indisponible (navigation privée, stockage bloqué) : l'application fonctionne alors en mémoire
function readStorage<T>(key: string): T[] {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeStorage<T>(key: string, items: T[]): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Stockage indisponible ou plein : les favoris restent en mémoire pour cette page
  }
}
