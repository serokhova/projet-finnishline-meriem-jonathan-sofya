import { inject, Service } from '@angular/core';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import { DigitransitApi } from '../api/digitransit-api';
import { Departure } from '../models/departure';
import { LatLon } from '../models/lat-lon';
import { LineSummary } from '../models/line';
import { Stop } from '../models/stop';

const MAX_RESULTS = 25;
const DEPARTURES_COUNT = 15;
export const NEARBY_MAX_STOPS = 30;

// Champs d'un arrêt communs à toutes les requêtes
const STOP_FIELDS = `
  fragment StopFields on Stop {
    gtfsId
    name
    code
    platformCode
    desc
    vehicleMode
    lat
    lon
  }
`;

const SEARCH_STOPS_QUERY = `
  query SearchStops($name: String!) {
    stops(name: $name) {
      ...StopFields
      routes {
        gtfsId
      }
    }
  }
  ${STOP_FIELDS}
`;

// Prochains passages d'un arrêt, communs au tableau des départs et aux favoris
const STOPTIME_FIELDS = `
  fragment StoptimeFields on Stoptime {
    scheduledDeparture
    realtimeDeparture
    departureDelay
    realtime
    realtimeState
    serviceDay
    headsign
    trip {
      gtfsId
      route {
        shortName
        mode
      }
    }
  }
`;

// Un identifiant de la carte peut désigner un quai (stop) ou une gare regroupant plusieurs quais (station) :
// on interroge les deux, un seul répond.
// `passages` inclut les arrivées : il permet de reconnaître un quai où l'on ne fait que descendre.
const STOP_DEPARTURES_QUERY = `
  query StopDepartures($id: String!, $count: Int!) {
    stop(id: $id) {
      ...BoardFields
    }
    station(id: $id) {
      ...BoardFields
    }
  }

  fragment BoardFields on Stop {
    ...StopFields
    stoptimesWithoutPatterns(numberOfDepartures: $count, omitNonPickups: true) {
      ...StoptimeFields
    }
    passages: stoptimesWithoutPatterns(numberOfDepartures: 1, timeRange: 86400) {
      pickupType
    }
  }
  ${STOP_FIELDS}
  ${STOPTIME_FIELDS}
`;

// Résumé d'un arrêt pour la popup de la carte : lignes qui le desservent et prochains passages
// regroupés par itinéraire (ligne + direction), comme sur les panneaux d'arrêt.
const STOP_SUMMARY_QUERY = `
  query StopSummary($id: String!, $count: Int!) {
    stop(id: $id) {
      ...SummaryFields
    }
    station(id: $id) {
      ...SummaryFields
    }
  }

  fragment SummaryFields on Stop {
    ...StopFields
    routes {
      gtfsId
      shortName
      mode
    }
    stoptimesForPatterns(numberOfDepartures: $count, omitNonPickups: true) {
      pattern {
        code
        headsign
        route {
          gtfsId
          shortName
          mode
        }
      }
      stoptimes {
        ...StoptimeFields
      }
    }
  }
  ${STOP_FIELDS}
  ${STOPTIME_FIELDS}
`;

// Lignes desservant un quai ou une gare (carte de survol)
const STOP_LINES_QUERY = `
  query StopLines($id: String!) {
    stop(id: $id) {
      routes {
        gtfsId
        shortName
        mode
      }
    }
    station(id: $id) {
      routes {
        gtfsId
        shortName
        mode
      }
    }
  }
`;

const STOPS_DEPARTURES_QUERY = `
  query StopsDepartures($ids: [String!]!, $count: Int!) {
    stops(ids: $ids) {
      ...NextDepartures
    }
    stations(ids: $ids) {
      ...NextDepartures
    }
  }

  fragment NextDepartures on Stop {
    gtfsId
    stoptimesWithoutPatterns(numberOfDepartures: $count, omitNonPickups: true) {
      ...StoptimeFields
    }
  }
  ${STOPTIME_FIELDS}
`;

const NEARBY_STOPS_QUERY = `
  query NearbyStops($lat: Float!, $lon: Float!, $radius: Int!, $first: Int!) {
    stopsByRadius(lat: $lat, lon: $lon, radius: $radius, first: $first) {
      edges {
        node {
          distance
          stop {
            ...StopFields
            routes {
              gtfsId
              shortName
              mode
            }
          }
        }
      }
    }
  }
  ${STOP_FIELDS}
`;

// Réponses brutes de l'API, converties en modèles de l'application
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

interface StoptimeDto {
  scheduledDeparture: number;
  realtimeDeparture: number;
  departureDelay: number;
  realtime: boolean;
  realtimeState: string;
  serviceDay: number;
  headsign: string | null;
  trip: { gtfsId: string; route: { shortName: string; mode: string } };
}

interface NearbyEdgeDto {
  node: { distance: number; stop: StopDto & { routes: LineSummary[] } };
}

export interface NearbyStop {
  stop: Stop;
  // distance à pied en mètres
  distance: number;
  lines: LineSummary[];
}

export interface StopWithDepartures {
  stop: Stop;
  departures: Departure[];
  // Quai de descente uniquement (ex. terminus Elielinaukio, quai 20) : des véhicules y arrivent mais n'en partent pas
  dropOffOnly: boolean;
}

// Prochains passages d'une même ligne dans une même direction
export interface DepartureGroup {
  line: LineSummary;
  headsign: string;
  // Code de l'itinéraire (pattern) : permet de dessiner le parcours sur la carte
  patternCode: string;
  departures: Departure[];
}

export interface StopSummary {
  stop: Stop;
  lines: LineSummary[];
  groups: DepartureGroup[];
  // Lignes de l'arrêt sans aucun passage à venir (ligne de nuit en journée, ligne saisonnière…)
  idleLines: LineSummary[];
}

interface SummaryDto extends StopDto {
  routes: LineSummary[];
  stoptimesForPatterns: {
    pattern: { code: string; headsign: string | null; route: LineSummary };
    stoptimes: StoptimeDto[];
  }[];
}

type BoardDto = StopDto & { stoptimesWithoutPatterns: StoptimeDto[]; passages: { pickupType: string | null }[] };
type NextDeparturesDto = { gtfsId: string; stoptimesWithoutPatterns: StoptimeDto[] } | null;

@Service()
export class StopsService {
  private readonly api = inject(DigitransitApi);
  // Les lignes d'un arrêt changent rarement : une requête par arrêt et par session suffit
  private readonly linesCache = new Map<string, Observable<LineSummary[]>>();

  // Lignes d'un arrêt, triées ; liste vide en cas d'erreur (information secondaire)
  getStopLines(id: string): Observable<LineSummary[]> {
    let lines = this.linesCache.get(id);
    if (!lines) {
      lines = this.api
        .query<{ stop: { routes: LineSummary[] } | null; station: { routes: LineSummary[] } | null }>(
          STOP_LINES_QUERY,
          { id }
        )
        .pipe(
          map(({ stop, station }) => sortLines((stop ?? station)?.routes ?? [])),
          catchError(() => {
            this.linesCache.delete(id);
            return of([]);
          }),
          shareReplay(1)
        );
      this.linesCache.set(id, lines);
    }
    return lines;
  }

  searchStops(name: string): Observable<Stop[]> {
    return this.api
      .query<{ stops: (StopDto & { routes: { gtfsId: string }[] })[] }>(SEARCH_STOPS_QUERY, { name })
      .pipe(
        map(({ stops }) =>
          // Un arrêt qu'aucune ligne ne dessert (quai saisonnier, ancien arrêt) n'a aucun départ à montrer
          sortByRelevance(stops.filter((stop) => stop.routes.length).map(toStop), name).slice(0, MAX_RESULTS)
        )
      );
  }

  // Arrêts autour d'une position, du plus proche au plus éloigné, avec les lignes qui les desservent
  getNearbyStops(position: LatLon, radius: number): Observable<NearbyStop[]> {
    return this.api
      .query<{ stopsByRadius: { edges: NearbyEdgeDto[] } }>(NEARBY_STOPS_QUERY, {
        lat: position.lat,
        lon: position.lon,
        radius,
        first: NEARBY_MAX_STOPS,
      })
      .pipe(
        map(({ stopsByRadius }) =>
          stopsByRadius.edges
            .filter(({ node }) => node.stop.routes.length)
            .map(({ node }) => ({ stop: toStop(node.stop), distance: node.distance, lines: sortLines(node.stop.routes) }))
            .sort((a, b) => a.distance - b.distance)
        )
      );
  }

  // Prochains départs de plusieurs arrêts en une seule requête, indexés par identifiant d'arrêt
  getNextDepartures(ids: string[], count: number): Observable<Map<string, Departure[]>> {
    return this.api
      .query<{ stops: NextDeparturesDto[]; stations: NextDeparturesDto[] }>(STOPS_DEPARTURES_QUERY, { ids, count })
      .pipe(
        map(({ stops, stations }) => {
          const departures = new Map<string, Departure[]>();
          for (const stop of [...stops, ...stations]) {
            // null : arrêt supprimé depuis son ajout aux favoris
            if (stop) departures.set(stop.gtfsId, stop.stoptimesWithoutPatterns.map(toDeparture));
          }
          return departures;
        })
      );
  }

  // null si l'identifiant ne correspond ni à un quai ni à une gare
  getStopSummary(id: string, perGroup: number): Observable<StopSummary | null> {
    return this.api
      .query<{ stop: SummaryDto | null; station: SummaryDto | null }>(STOP_SUMMARY_QUERY, { id, count: perGroup })
      .pipe(
        map(({ stop, station }) => {
          const summary = stop ?? station;
          return summary ? toSummary(summary, perGroup) : null;
        })
      );
  }

  // null si l'identifiant ne correspond ni à un quai ni à une gare
  getDepartures(id: string): Observable<StopWithDepartures | null> {
    return this.api
      .query<{ stop: BoardDto | null; station: BoardDto | null }>(STOP_DEPARTURES_QUERY, {
        id,
        count: DEPARTURES_COUNT,
      })
      .pipe(
        map(({ stop, station }) => {
          const board = stop ?? station;
          if (!board) return null;
          const departures = board.stoptimesWithoutPatterns.map(toDeparture);
          return {
            stop: toStop(board),
            departures,
            dropOffOnly:
              departures.length === 0 &&
              board.passages.length > 0 &&
              board.passages.every((passage) => passage.pickupType === 'NONE'),
          };
        })
      );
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

// serviceDay = minuit du jour de service ; les horaires sont en secondes depuis ce minuit
function toDeparture(dto: StoptimeDto): Departure {
  return {
    tripId: dto.trip.gtfsId,
    line: dto.trip.route.shortName,
    mode: dto.trip.route.mode,
    headsign: dto.headsign ?? '',
    departureTime: dto.serviceDay + dto.realtimeDeparture,
    scheduledTime: dto.serviceDay + dto.scheduledDeparture,
    delaySeconds: dto.departureDelay,
    realtime: dto.realtime,
    canceled: dto.realtimeState === 'CANCELED',
  };
}

function toSummary(dto: SummaryDto, perGroup: number): StopSummary {
  const now = Date.now() / 1000;
  // Une même ligne peut avoir plusieurs itinéraires vers la même destination (variantes) : on les fusionne
  const groups = new Map<string, DepartureGroup>();
  for (const { pattern, stoptimes } of dto.stoptimesForPatterns) {
    const headsign = pattern.headsign ?? '';
    const key = `${pattern.route.gtfsId}|${headsign}`;
    const group = groups.get(key) ?? { line: pattern.route, headsign, patternCode: pattern.code, departures: [] };
    group.departures.push(...stoptimes.map(toDeparture).filter((departure) => departure.departureTime >= now - 60));
    groups.set(key, group);
  }

  // L'API ne trie pas les passages : ordre chronologique, puis groupes par prochain départ
  const upcoming = [...groups.values()]
    .map((group) => ({
      ...group,
      departures: group.departures.sort((a, b) => a.departureTime - b.departureTime).slice(0, perGroup),
    }))
    .filter((group) => group.departures.length)
    .sort((a, b) => a.departures[0].departureTime - b.departures[0].departureTime);

  const running = new Set(upcoming.map((group) => group.line.gtfsId));
  const lines = sortLines(dto.routes);
  return {
    stop: toStop(dto),
    lines,
    groups: upcoming,
    idleLines: lines.filter((line) => !running.has(line.gtfsId)),
  };
}

// Ordre naturel des numéros de ligne : 2, 7, 9, 9N, 11, 13H, 500…
const LINE_ORDER = new Intl.Collator('en', { numeric: true });

function sortLines(lines: LineSummary[]): LineSummary[] {
  return [...lines].sort((a, b) => LINE_ORDER.compare(a.shortName, b.shortName));
}

// Les arrêts dont le nom commence par la recherche passent en premier, puis ordre alphabétique
function sortByRelevance(stops: Stop[], query: string): Stop[] {
  const q = query.toLowerCase();
  const rank = (stop: Stop) => (stop.name.toLowerCase().startsWith(q) ? 0 : 1);
  return [...stops].sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name) || (a.code ?? '').localeCompare(b.code ?? '')
  );
}
