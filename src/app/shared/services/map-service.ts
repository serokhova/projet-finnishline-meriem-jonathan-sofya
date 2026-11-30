import { OnDestroy, Service, signal } from '@angular/core';
import { Observable } from 'rxjs';
import L from '../utils/leaflet-vectorgrid';
import { environment } from '../../../environments/environment';
import { Stop } from '../../core/models/stop';
import { LatLon } from '../../core/models/lat-lon';
import { modeColor } from '../constants/transport-modes';
import { HSL_AREA } from '../constants/hsl-area';

// Une instance par carte : à déclarer dans les `providers` du composant qui affiche la carte.
// La carte Leaflet est détruite avec ce composant.
@Service({ autoProvided: false })
export class MapService implements OnDestroy {
    private apiMapUrl = 'https://cdn.digitransit.fi/map/v3/hsl-map-en';
    private apiStopsUrl = 'https://cdn.digitransit.fi/map/v3/hsl/en/stops,stations';
    private map?: L.Map;

    // Position de l'utilisateur, mémorisée pour être redessinée si la carte est recréée
    private userLatLng: L.LatLngTuple | null = null;
    private userMarker?: L.CircleMarker;

    // Départ (A) et arrivée (B) d'un trajet ; conservés pour être redessinés si la carte est recréée
    private endpoints: { from: LatLon | null; to: LatLon | null } = { from: null, to: null };
    private endpointMarkers: L.Marker[] = [];

    // Tracé affiché (ligne ou trajet) ; conservé pour être remis sur la carte si elle est recréée
    private routeLayer?: L.LayerGroup;

    // Arrêt sélectionné sur la carte
    private readonly _selectedStop = signal<Stop | null>(null);
    readonly selectedStop = this._selectedStop.asReadonly();

    clearSelectedStop(): void {
        this._selectedStop.set(null);
    }

    // Centre la carte sur un arrêt (ex. résultat de recherche) et l'affiche dans la popup.
    // `select: false` centre seulement la carte, sans ouvrir la popup (ex. tableau des départs déjà affiché)
    focusStop(stop: Stop, { zoom = 17, select = true }: { zoom?: number; select?: boolean } = {}): void {
        if (this.map && stop.lat != null && stop.lon != null) {
            this.map.flyTo([stop.lat, stop.lon], zoom, { duration: 0.8 });
        }
        if (select) {
            this._selectedStop.set(stop);
        }
    }

    displayMap(elementId: string, center: L.LatLngExpression = [60.1699, 24.9384], zoom = 13): L.Map {
        this.map?.remove();

        // La carte ne sort pas de la région HSL : au-delà, l'API n'a ni arrêts ni itinéraires
        this.map = L.map(elementId, {
            maxBounds: [
                [HSL_AREA.minLat, HSL_AREA.minLon],
                [HSL_AREA.maxLat, HSL_AREA.maxLon],
            ],
            maxBoundsViscosity: 1,
            minZoom: 10,
        }).setView(center, zoom);

        L.tileLayer(
            `${this.apiMapUrl}/{z}/{x}/{y}{r}.png?digitransit-subscription-key=${environment.digitransitSubscriptionKey}`,
            {
                tileSize: 512,
                zoomOffset: -1,
                minZoom: 1,
                maxZoom: 19,
                attribution:
                    '&copy; <a href="https://digitransit.fi/">Digitransit</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            }
        ).addTo(this.map);

        this.displayStops();
        this.routeLayer?.addTo(this.map);
        this.renderUserPosition();
        this.renderEndpoints();

        return this.map;
    }

    // Affiche le point bleu « vous êtes ici » et centre la carte dessus
    showUserPosition(position: LatLon | null): void {
        this.userLatLng = position ? [position.lat, position.lon] : null;
        this.renderUserPosition();
        if (this.map && this.userLatLng) {
            this.map.flyTo(this.userLatLng, 15, { duration: 0.8 });
        }
    }

    // Dessine le parcours d'une ligne avec ses arrêts (cliquables) et cadre la carte dessus
    showLine(path: LatLon[], stops: Stop[], color: string): void {
        const layer = L.layerGroup();
        L.polyline(
            path.map((point): L.LatLngTuple => [point.lat, point.lon]),
            { color, weight: 5, opacity: 0.85, interactive: false }
        ).addTo(layer);

        for (const stop of stops) {
            if (stop.lat == null || stop.lon == null) continue;
            L.circleMarker([stop.lat, stop.lon], {
                radius: 5,
                weight: 3,
                color,
                fillColor: '#fff',
                fillOpacity: 1,
            })
                .bindTooltip(stop.name)
                .on('click', () => this._selectedStop.set(stop))
                .addTo(layer);
        }

        this.setRoute(layer, path);
    }

    // Dessine un trajet étape par étape : à pied en pointillés gris, sinon aux couleurs du mode
    showItinerary(legs: { mode: string; path: LatLon[] }[]): void {
        const layer = L.layerGroup();
        for (const leg of legs) {
            const walking = leg.mode === 'WALK';
            L.polyline(
                leg.path.map((point): L.LatLngTuple => [point.lat, point.lon]),
                walking
                    ? { color: '#6c757d', weight: 4, dashArray: '2 8', interactive: false }
                    : { color: modeColor(leg.mode), weight: 6, opacity: 0.9, interactive: false }
            ).addTo(layer);
        }
        this.setRoute(layer, legs.flatMap((leg) => leg.path));
    }

    // Marqueurs A / B du calculateur d'itinéraire ; la carte se centre sur ceux qui sont connus
    showEndpoints(from: LatLon | null, to: LatLon | null): void {
        this.endpoints = { from, to };
        this.renderEndpoints();

        const points = [from, to].filter((point) => point !== null);
        if (!this.map || !this.hasSize() || !points.length) return;

        if (points.length === 1) {
            this.map.flyTo([points[0].lat, points[0].lon], 15, { duration: 0.8 });
        } else {
            const bounds = L.latLngBounds(points.map((point): L.LatLngTuple => [point.lat, point.lon]));
            this.map.flyToBounds(bounds, { padding: [50, 50], maxZoom: 16, duration: 0.8 });
        }
    }

    clearRoute(): void {
        this.routeLayer?.remove();
        this.routeLayer = undefined;
    }

    // Émet le prochain point cliqué sur la carte, puis se termine. Se désabonner annule la sélection.
    // On écoute le clic DOM du conteneur : à partir du zoom 13, la couche vectorielle des arrêts
    // capte les clics et l'événement 'click' de la carte Leaflet n'est plus émis.
    pickLocation(): Observable<LatLon> {
        return new Observable<LatLon>((subscriber) => {
            const map = this.map;
            if (!map) {
                subscriber.complete();
                return;
            }

            const container = map.getContainer();
            // Un glisser-déposer de la carte se termine aussi par un clic : on l'ignore
            let dragged = false;
            const onDragStart = () => (dragged = true);

            const onClick = (e: MouseEvent) => {
                const onControl = (e.target as HTMLElement).closest('.leaflet-control');
                if (onControl || dragged) {
                    dragged = false;
                    return;
                }

                const latlng = map.mouseEventToLatLng(e);
                subscriber.next({ lat: latlng.lat, lon: latlng.lng });
                subscriber.complete();
            };

            container.style.cursor = 'crosshair';
            container.addEventListener('click', onClick);
            map.on('dragstart', onDragStart);

            return () => {
                container.removeEventListener('click', onClick);
                map.off('dragstart', onDragStart);
                container.style.cursor = '';
            };
        });
    }

    ngOnDestroy(): void {
        this.map?.remove();
        this.map = undefined;
    }

    // Remplace le tracé affiché et cadre la carte dessus
    private setRoute(layer: L.LayerGroup, path: LatLon[]): void {
        this.clearRoute();
        this.routeLayer = layer;
        if (!this.map) return;

        layer.addTo(this.map);
        const bounds = L.latLngBounds(path.map((point): L.LatLngTuple => [point.lat, point.lon]));
        if (bounds.isValid() && this.hasSize()) {
            this.map.flyToBounds(bounds, { padding: [30, 30], duration: 0.8 });
        }
    }

    // flyTo de Leaflet calcule des NaN si la carte n'a pas de taille (conteneur masqué) : on ne l'anime pas
    private hasSize(): boolean {
        const size = this.map?.getSize();
        return !!size && size.x > 0 && size.y > 0;
    }

    private renderEndpoints(): void {
        this.endpointMarkers.forEach((marker) => marker.remove());
        this.endpointMarkers = [];
        if (!this.map) return;

        const entries: [string, LatLon | null][] = [['A', this.endpoints.from], ['B', this.endpoints.to]];
        for (const [letter, point] of entries) {
            if (!point) continue;
            const icon = L.divIcon({
                className: 'endpoint-marker',
                html: letter,
                iconSize: [28, 28],
                iconAnchor: [14, 14],
            });
            this.endpointMarkers.push(L.marker([point.lat, point.lon], { icon, keyboard: false }).addTo(this.map));
        }
    }

    private renderUserPosition(): void {
        this.userMarker?.remove();
        this.userMarker = undefined;
        if (!this.map || !this.userLatLng) return;

        this.userMarker = L.circleMarker(this.userLatLng, {
            radius: 8,
            weight: 3,
            color: '#fff',
            fillColor: '#0d6efd',
            fillOpacity: 1,
            interactive: false,
        }).addTo(this.map);
    }

    // Couche vectorielle des arrêts (stops) et gares (stations) de Digitransit
    private displayStops(): void {
        if (!this.map) return;

        // Les tuiles contiennent aussi des points sans aucune ligne (ex. quais saisonniers « HSLlautta »
        // de Kauppatori) : ils ne mènent à aucun départ, on ne les dessine pas (style vide = rien affiché).
        const stopStyle = (properties: { type?: string; routes?: string }, radius = 4) =>
            hasLines(properties)
                ? {
                      radius,
                      weight: 2,
                      color: modeColor(properties.type),
                      fill: true,
                      fillColor: '#fff',
                      fillOpacity: 1,
                  }
                : [];

        const stopsLayer = L.vectorGrid.protobuf(
            `${this.apiStopsUrl}/{z}/{x}/{y}.pbf?digitransit-subscription-key=${environment.digitransitSubscriptionKey}`,
            {
                rendererFactory: L.canvas.tile,
                interactive: true,
                minZoom: 13,
                maxZoom: 19,
                getFeatureId: (feature) => feature.properties.gtfsId,
                vectorTileLayerStyles: {
                    stops: (properties: any) => stopStyle(properties),
                    stations: (properties: any) => stopStyle(properties, 6),
                } as any,
            }
        );

        stopsLayer.on('click', (e: any) => this._selectedStop.set(e.layer.properties as Stop));

        stopsLayer.addTo(this.map);
    }
}

// `routes` est une liste JSON (« [] » quand aucune ligne ne dessert le point)
function hasLines(properties: { routes?: string }): boolean {
    return !!properties.routes && properties.routes !== '[]';
}
