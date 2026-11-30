import { Service, signal } from '@angular/core';
import { Stop } from '../models/stop';

// Arrêts favoris de la session (en mémoire, perdus au rechargement de la page)
@Service()
export class FavoritesService {
    private readonly _stops = signal<Stop[]>([]);
    readonly stops = this._stops.asReadonly();

    isFavorite(gtfsId: string): boolean {
        return this._stops().some((stop) => stop.gtfsId === gtfsId);
    }

    toggle(stop: Stop): void {
        if (this.isFavorite(stop.gtfsId)) {
            this.remove(stop.gtfsId);
        } else {
            this._stops.update((stops) => [...stops, stop]);
        }
    }

    remove(gtfsId: string): void {
        this._stops.update((stops) => stops.filter((stop) => stop.gtfsId !== gtfsId));
    }
}
