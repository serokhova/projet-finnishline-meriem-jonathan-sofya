import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DigitransitApi } from '../../core/api/digitransit-api';
import { Stop } from '../../core/models/stop';

const MAX_RESULTS = 25;

const SEARCH_STOPS_QUERY = `
  query SearchStops($name: String!) {
    stops(name: $name) {
      gtfsId
      name
      code
      platformCode
      desc
      vehicleMode
      lat
      lon
    }
  }
`;

// Réponse brute de l'API, convertie en modèle Stop de l'application
interface StopDto {
  gtfsId: string;
  name: string;
  code: string | null;
  platformCode: string | null;
  desc: string | null;
  vehicleMode: string | null;
  lat: number;
  lon: number;
}

@Service()
export class StopsService {
  private readonly api = inject(DigitransitApi);

  searchStops(name: string): Observable<Stop[]> {
    return this.api
      .query<{ stops: StopDto[] }>(SEARCH_STOPS_QUERY, { name })
      .pipe(map(({ stops }) => sortByRelevance(stops.map(toStop), name).slice(0, MAX_RESULTS)));
  }
}

function toStop(dto: StopDto): Stop {
  return {
    gtfsId: dto.gtfsId,
    name: dto.name,
    code: dto.code ?? undefined,
    platform: dto.platformCode ?? undefined,
    desc: dto.desc ?? undefined,
    type: dto.vehicleMode ?? undefined,
    lat: dto.lat,
    lon: dto.lon,
  };
}

// Les arrêts dont le nom commence par la recherche passent en premier, puis ordre alphabétique
function sortByRelevance(stops: Stop[], query: string): Stop[] {
  const q = query.toLowerCase();
  const rank = (stop: Stop) => (stop.name.toLowerCase().startsWith(q) ? 0 : 1);
  return [...stops].sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name) || (a.code ?? '').localeCompare(b.code ?? '')
  );
}
