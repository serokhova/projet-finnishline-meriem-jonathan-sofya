import { LatLon } from '../../core/models/lat-lon';

// Décode une polyligne encodée (format Google, précision 1e-5) renvoyée par Digitransit dans legGeometry.points.
// Chaque coordonnée est l'écart avec la précédente, découpé en blocs de 5 bits (caractères ASCII décalés de 63).
export function decodePolyline(encoded: string): LatLon[] {
  const points: LatLon[] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;

  while (index < encoded.length) {
    lat += readValue();
    lon += readValue();
    points.push({ lat: lat / 1e5, lon: lon / 1e5 });
  }
  return points;

  function readValue(): number {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    // Le bit de poids faible porte le signe
    return result & 1 ? ~(result >> 1) : result >> 1;
  }
}
