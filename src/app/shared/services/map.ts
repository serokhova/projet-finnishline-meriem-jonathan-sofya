import { Service, signal } from '@angular/core';
import L from '../utils/leaflet-vectorgrid';
import { environment } from '../../../environments/environment';
import { Stop } from '../../core/models/stop';

// Couleurs officielles HSL par mode de transport
const STOP_COLORS: Record<string, string> = {
    BUS: '#007AC9',
    TRAM: '#00985F',
    RAIL: '#8C4799',
    SUBWAY: '#FF6319',
    FERRY: '#00B9E4',
};

@Service()
export class Map {
    private apiMapUrl = 'https://cdn.digitransit.fi/map/v3/hsl-map-en';
    private apiStopsUrl = 'https://cdn.digitransit.fi/map/v3/hsl/en/stops,stations';
    private map?: L.Map;

    // Arrêt sélectionné sur la carte 
    private readonly _selectedStop = signal<Stop | null>(null);
    readonly selectedStop = this._selectedStop.asReadonly();

    clearSelectedStop(): void {
        this._selectedStop.set(null);
    }

    displayMap(elementId: string, center: L.LatLngExpression = [60.1699, 24.9384], zoom = 13): L.Map {
        this.map?.remove();

        this.map = L.map(elementId).setView(center, zoom);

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

        return this.map;
    }

    // Couche vectorielle des arrêts (stops) et gares (stations) de Digitransit
    private displayStops(): void {
        if (!this.map) return;

        const stopStyle = (properties: { type?: string }): L.CircleMarkerOptions => ({
            radius: 4,
            weight: 2,
            color: STOP_COLORS[properties.type ?? ''] ?? '#666',
            fill: true,
            fillColor: '#fff',
            fillOpacity: 1,
        });

        const stopsLayer = L.vectorGrid.protobuf(
            `${this.apiStopsUrl}/{z}/{x}/{y}.pbf?digitransit-subscription-key=${environment.digitransitSubscriptionKey}`,
            {
                rendererFactory: L.canvas.tile,
                interactive: true,
                minZoom: 13,
                maxZoom: 19,
                getFeatureId: (feature) => feature.properties.gtfsId,
                vectorTileLayerStyles: {
                    stops: stopStyle,
                    stations: (properties) => ({ ...stopStyle(properties), radius: 6 }),
                },
            }
        );

        stopsLayer.on('click', (e: any) => this._selectedStop.set(e.layer.properties as Stop));

        stopsLayer.addTo(this.map);
    }
}
