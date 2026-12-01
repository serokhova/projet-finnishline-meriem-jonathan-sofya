import { Service } from '@angular/core';
import mqtt from 'mqtt';
import { auditTime, map, Observable, scan } from 'rxjs';
import { Vehicle } from '../models/vehicle';

// Flux public HSL High-Frequency Positioning (MQTT, sans clé)
const HFP_URL = 'wss://mqtt.hsl.fi:443/';
const STALE_MS = 30_000;
const RENDER_MS = 1_000;

interface HfpPosition {
  desi: string;
  oper: number;
  veh: number;
  lat: number | null;
  long: number | null;
  hdg: number | null;
  spd: number | null;
  dl: number | null;
}

@Service()
export class VehiclesService {
  watchLine(lineId: string, directionId: number): Observable<Vehicle[]> {
    // HFP : identifiant sans préfixe « HSL: », direction 1 / 2
    const topic = `/hfp/v2/journey/ongoing/vp/+/+/+/${lineId.replace(/^HSL:/, '')}/${directionId + 1}/#`;

    return positions(topic).pipe(
      scan((vehicles, vehicle) => {
        const now = Date.now();
        vehicles.set(vehicle.id, vehicle);
        for (const [id, known] of vehicles) {
          if (now - known.updatedAt > STALE_MS) vehicles.delete(id);
        }
        return vehicles;
      }, new Map<string, Vehicle>()),
      auditTime(RENDER_MS),
      map((vehicles) => [...vehicles.values()])
    );
  }
}

function positions(topic: string): Observable<Vehicle> {
  return new Observable<Vehicle>((subscriber) => {
    const client = mqtt.connect(HFP_URL);
    client.on('connect', () => client.subscribe(topic));
    client.on('message', (_topic, payload) => {
      const vehicle = toVehicle(JSON.parse(payload.toString()).VP);
      if (vehicle) subscriber.next(vehicle);
    });
    client.on('error', (error) => subscriber.error(error));
    return () => client.end(true);
  });
}

function toVehicle(vp: HfpPosition | undefined): Vehicle | null {
  if (!vp || vp.lat == null || vp.long == null) return null;
  return {
    id: `${vp.oper}/${vp.veh}`,
    line: vp.desi,
    lat: vp.lat,
    lon: vp.long,
    // Cap peu fiable à l'arrêt
    heading: vp.spd ? vp.hdg : null,
    // HFP : négatif = en retard
    delaySeconds: -(vp.dl ?? 0),
    // Heure de réception, pour ne pas dépendre de l'horloge du serveur
    updatedAt: Date.now(),
  };
}
