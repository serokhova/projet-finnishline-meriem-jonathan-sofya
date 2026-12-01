import { computed, effect, OnDestroy, Service, signal } from '@angular/core';
import { Observable } from 'rxjs';
import L from '../utils/leaflet-vectorgrid';
import { environment } from '../../../environments/environment';
import { Stop } from '../../core/models/stop';
import { Vehicle } from '../../core/models/vehicle';
import { LatLon } from '../../core/models/lat-lon';
import { modeColor, modeIcon, modeStopIcon } from '../constants/transport-modes';
import { HSL_AREA } from '../constants/hsl-area';

@Service({ autoProvided: false })
export class MapService implements OnDestroy {
    private apiMapUrl = 'https://cdn.digitransit.fi/map/v3/hsl-map-en';
    private apiStopsUrl = 'https://cdn.digitransit.fi/map/v3/hsl/en/stops,stations';
    private map?: L.Map;

    private userLatLng: L.LatLngTuple | null = null;
    private userMarker?: L.CircleMarker;

    private endpoints: { from: LatLon | null; to: LatLon | null } = { from: null, to: null };
    private endpointMarkers: L.Marker[] = [];

    private readonly vehicleMarkers = new Map<string, L.Marker>();

    private routeLayer?: L.LayerGroup;

    private readonly _selectedStop = signal<Stop | null>(null);
    readonly selectedStop = this._selectedStop.asReadonly();

    // Autres arrêts au même poteau que l'arrêt cliqué
    private readonly _colocatedStops = signal<Stop[]>([]);
    readonly colocatedStops = this._colocatedStops.asReadonly();

    // Arrêt de la page affichée : reste marqué quand la popup est fermée
    private readonly pinnedStop = signal<Stop | null>(null);
    private readonly highlightedStop = computed(() => this._selectedStop() ?? this.pinnedStop());
    private highlightMarker?: L.Marker;

    private readonly _hoveredStop = signal<{ stop: Stop; colocated: Stop[]; x: number; y: number } | null>(null);
    readonly hoveredStop = this._hoveredStop.asReadonly();
    private hoverTimer?: ReturnType<typeof setTimeout>;

    constructor() {
        effect(() => this.renderHighlight(this.highlightedStop()));
    }

    switchToColocated(stop: Stop): void {
        const current = this._selectedStop();
        this._colocatedStops.update((others) => [
            ...others.filter((other) => other.gtfsId !== stop.gtfsId),
            ...(current ? [current] : []),
        ]);
        this._selectedStop.set(stop);
    }

    clearSelectedStop(): void {
        this._selectedStop.set(null);
        this._colocatedStops.set([]);
    }

    pinStop(stop: Stop | null): void {
        this.pinnedStop.set(stop);
    }

    focusStop(stop: Stop, { zoom = 17, select = true }: { zoom?: number; select?: boolean } = {}): void {
        if (this.map && stop.lat != null && stop.lon != null) {
            this.moveTo([stop.lat, stop.lon], zoom);
        }
        if (select) {
            this._selectedStop.set(stop);
            this._colocatedStops.set([]);
        } else {
            this.pinnedStop.set(stop);
        }
    }

    displayMap(elementId: string, center: L.LatLngExpression = [60.1699, 24.9384], zoom = 13): L.Map {
        this.map?.remove();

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
        this.renderHighlight(this.highlightedStop());

        return this.map;
    }

    showUserPosition(position: LatLon | null): void {
        this.userLatLng = position ? [position.lat, position.lon] : null;
        this.renderUserPosition();
        if (this.map && this.userLatLng) {
            this.moveTo(this.userLatLng, 15);
        }
    }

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
                .on('click', () => {
                    this._selectedStop.set(stop);
                    this._colocatedStops.set([]);
                })
                .addTo(layer);
        }

        this.setRoute(layer, path);
    }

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

    showEndpoints(from: LatLon | null, to: LatLon | null): void {
        this.endpoints = { from, to };
        this.renderEndpoints();

        const points = [from, to].filter((point) => point !== null);
        if (!this.map || !this.hasSize() || !points.length) return;

        if (points.length === 1) {
            this.moveTo([points[0].lat, points[0].lon], 15);
        } else {
            const bounds = L.latLngBounds(points.map((point): L.LatLngTuple => [point.lat, point.lon]));
            this.map.flyToBounds(bounds, { padding: [50, 50], maxZoom: 16, duration: 0.8 });
        }
    }

    // Marqueurs réutilisés : seuls position et cap changent à chaque mise à jour
    showVehicles(vehicles: Vehicle[], mode: string): void {
        if (!this.map) return;
        const seen = new Set<string>();
        for (const vehicle of vehicles) {
            seen.add(vehicle.id);
            let marker = this.vehicleMarkers.get(vehicle.id);
            if (!marker) {
                marker = L.marker([vehicle.lat, vehicle.lon], {
                    icon: vehicleIcon(mode),
                    keyboard: false,
                    zIndexOffset: 500,
                })
                    .bindTooltip('', { direction: 'top', offset: [0, -14] })
                    .addTo(this.map);
                marker.getElement()?.style.setProperty('--vehicle-color', modeColor(mode));
                this.vehicleMarkers.set(vehicle.id, marker);
            } else {
                marker.setLatLng([vehicle.lat, vehicle.lon]);
            }
            const element = marker.getElement();
            element?.classList.toggle('vehicle-marker--moving', vehicle.heading != null);
            element?.style.setProperty('--vehicle-heading', `${vehicle.heading ?? 0}deg`);
            marker.setTooltipContent(vehicleLabel(vehicle));
        }
        for (const [id, marker] of this.vehicleMarkers) {
            if (!seen.has(id)) {
                marker.remove();
                this.vehicleMarkers.delete(id);
            }
        }
    }

    clearVehicles(): void {
        this.vehicleMarkers.forEach((marker) => marker.remove());
        this.vehicleMarkers.clear();
    }

    clearRoute(): void {
        this.routeLayer?.remove();
        this.routeLayer = undefined;
    }

    pickLocation(): Observable<LatLon> {
        return new Observable<LatLon>((subscriber) => {
            const map = this.map;
            if (!map) {
                subscriber.complete();
                return;
            }

            const container = map.getContainer();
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
        clearTimeout(this.hoverTimer);
        this.map?.remove();
        this.map = undefined;
    }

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

    // flyTo produit des NaN sur une carte sans taille : placement direct dans ce cas
    private moveTo(center: L.LatLngTuple, zoom: number): void {
        if (!this.map) return;
        if (this.hasSize()) {
            this.map.flyTo(center, zoom, { duration: 0.8 });
        } else {
            this.map.setView(center, zoom, { animate: false });
        }
    }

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

    private renderHighlight(stop: Stop | null): void {
        this.highlightMarker?.remove();
        this.highlightMarker = undefined;
        if (!this.map || !stop || stop.lat == null || stop.lon == null) return;

        const glyph = modeIcon(stop.type);
        const icon = L.divIcon({
            className: 'stop-pin',
            html:
                `<span class="stop-pin__head">${glyph ? `<img src="${glyph}" alt="">` : ''}</span>` +
                '<span class="stop-pin__dot"></span>',
            iconSize: [PIN_WIDTH, PIN_HEIGHT],
            iconAnchor: [PIN_WIDTH / 2, PIN_HEIGHT - 5],
        });
        this.highlightMarker = L.marker([stop.lat, stop.lon], { icon, interactive: false, keyboard: false, zIndexOffset: 1000 })
            .addTo(this.map);
        this.highlightMarker.getElement()?.style.setProperty('--stop-color', modeColor(stop.type));
    }

    private renderUserPosition(): void {
        this.userMarker?.remove();
        this.userMarker = undefined;
        if (!this.map || !this.userLatLng) return;

        this.userMarker = L.circleMarker(this.userLatLng, {
            radius: 8,
            weight: 3,
            color: '#fff',
            fillColor: '#007ac9',
            fillOpacity: 1,
            interactive: false,
        }).addTo(this.map);
    }

    private displayStops(): void {
        if (!this.map) return;
        const stopStyle = (properties: { type?: string; routes?: string }, zoom: number, station: boolean) => {
            const iconUrl = modeStopIcon(properties.type);
            if (!iconUrl || !hasLines(properties) || !isShownAt(properties.type, station, zoom)) return [];
            return { icon: stopIcon(iconUrl, iconSize(zoom, station)) };
        };

        const stopsLayer = L.vectorGrid.protobuf(
            `${this.apiStopsUrl}/{z}/{x}/{y}.pbf?digitransit-subscription-key=${environment.digitransitSubscriptionKey}`,
            {
                rendererFactory: L.canvas.tile,
                interactive: true,
                minZoom: 10,
                maxZoom: 19,
                getFeatureId: (feature) => feature.properties.gtfsId,
                vectorTileLayerStyles: {
                    stops: (properties: any, zoom: number) => stopStyle(properties, zoom, false),
                    stations: (properties: any, zoom: number) => stopStyle(properties, zoom, true),
                } as any,
            }
        );

        stopsLayer.on('click', (e: any) => {
            this._selectedStop.set(withPosition(e.layer.properties, e.latlng));
            this._colocatedStops.set(colocatedFrom(e));
        });

        stopsLayer.on('mouseover', (e: any) => {
            this.clearHover();
            const stop = withPosition(e.layer.properties, e.latlng);
            const colocated = colocatedFrom(e);
            this.hoverTimer = setTimeout(() => {
                if (!this.map) return;
                const point = this.map.latLngToContainerPoint(e.latlng);
                const half = HOVER_CARD_MAX_WIDTH / 2 + 8;
                const x = Math.min(Math.max(point.x, half), Math.max(half, this.map.getSize().x - half));
                this._hoveredStop.set({ stop, colocated, x, y: point.y });
            }, HOVER_DELAY_MS);
        });
        stopsLayer.on('mouseout', () => this.clearHover());
        this.map.on('movestart zoomstart', () => this.clearHover());

        stopsLayer.addTo(this.map);
    }

    private clearHover(): void {
        clearTimeout(this.hoverTimer);
        this._hoveredStop.set(null);
    }
}

function hasLines(properties: { routes?: string }): boolean {
    return !!properties.routes && properties.routes !== '[]';
}

// Évite d'afficher la carte de survol au simple passage de la souris
const HOVER_DELAY_MS = 300;
// = max-width de StopHoverCard
const HOVER_CARD_MAX_WIDTH = 280;

const PIN_WIDTH = 48;
const PIN_HEIGHT = 66;

// Zoom minimal par type d'arrêt : en vue d'ensemble, seules les gares et les arrêts principaux
const STATION_MIN_ZOOM: Record<string, number> = { RAIL: 10, SUBWAY: 10 };
const STATION_DEFAULT_MIN_ZOOM = 12;
const STOP_MIN_ZOOM: Record<string, number> = { FERRY: 12, TRAM: 13, BUS: 14, RAIL: 15, SUBWAY: 15 };

function isShownAt(mode: string | undefined, station: boolean, zoom: number): boolean {
    const minZoom = station
        ? STATION_MIN_ZOOM[mode ?? ''] ?? STATION_DEFAULT_MIN_ZOOM
        : STOP_MIN_ZOOM[mode ?? ''] ?? Infinity;
    return zoom >= minZoom;
}

function iconSize(zoom: number, station: boolean): number {
    if (zoom >= 15) return station ? 28 : 22;
    if (zoom >= 13) return station ? 24 : 18;
    return station ? 20 : 16;
}

const stopIcons = new Map<string, L.Icon>();

function stopIcon(url: string, size: number): L.Icon {
    const key = `${url}@${size}`;
    let icon = stopIcons.get(key);
    if (!icon) {
        icon = L.icon({ iconUrl: url, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
        stopIcons.set(key, icon);
    }
    return icon;
}

function withPosition(properties: Stop, latlng: L.LatLng): Stop {
    return { ...properties, lat: latlng.lat, lon: latlng.lng };
}

function colocatedFrom(e: { colocated?: Stop[]; latlng: L.LatLng }): Stop[] {
    return (e.colocated ?? []).map((properties) => withPosition(properties, e.latlng));
}

function vehicleIcon(mode: string): L.DivIcon {
    const glyph = modeIcon(mode);
    return L.divIcon({
        className: 'vehicle-marker',
        html: `<span class="vehicle-marker__arrow"></span><span class="vehicle-marker__body">${glyph ? `<img src="${glyph}" alt="">` : ''}</span>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
    });
}

function vehicleLabel(vehicle: Vehicle): string {
    const minutes = Math.round(vehicle.delaySeconds / 60);
    const status = minutes > 0 ? `${minutes} min late` : minutes < 0 ? `${-minutes} min early` : 'on time';
    return `${vehicle.line} · ${status}`;
}
