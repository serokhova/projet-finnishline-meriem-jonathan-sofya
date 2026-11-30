import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DigitransitApi } from '../api/digitransit-api';
import { Itinerary, Leg, LegPlace } from '../models/itinerary';
import { LatLon } from '../models/lat-lon';
import { Place } from '../models/place';
import { decodePolyline } from '../../shared/utils/polyline';

const ITINERARY_COUNT = 5;

const PLAN_QUERY = `
  query Plan($origin: PlanLabeledLocationInput!, $destination: PlanLabeledLocationInput!, $first: Int!) {
    planConnection(origin: $origin, destination: $destination, first: $first) {
      edges {
        node {
          start
          end
          duration
          walkDistance
          numberOfTransfers
          legs {
            mode
            start {
              scheduledTime
              estimated {
                time
              }
            }
            end {
              scheduledTime
              estimated {
                time
              }
            }
            duration
            distance
            realTime
            headsign
            from {
              ...LegPlaceFields
            }
            to {
              ...LegPlaceFields
            }
            route {
              gtfsId
              shortName
              longName
              mode
            }
            intermediateStops {
              gtfsId
            }
            legGeometry {
              points
            }
          }
        }
      }
    }
  }

  fragment LegPlaceFields on Place {
    name
    stop {
      gtfsId
      platformCode
    }
  }
`;

// Réponses brutes de l'API ; les heures sont des dates ISO (« 2026-11-30T12:49:16+02:00 »)
interface LegTimeDto {
  scheduledTime: string;
  estimated: { time: string } | null;
}

interface LegPlaceDto {
  name: string;
  stop: { gtfsId: string; platformCode: string | null } | null;
}

interface LegDto {
  mode: string;
  start: LegTimeDto;
  end: LegTimeDto;
  duration: number;
  distance: number;
  realTime: boolean;
  headsign: string | null;
  from: LegPlaceDto;
  to: LegPlaceDto;
  route: { gtfsId: string; shortName: string | null; longName: string | null; mode: string } | null;
  intermediateStops: { gtfsId: string }[] | null;
  legGeometry: { points: string } | null;
}

interface ItineraryDto {
  start: string;
  end: string;
  duration: number;
  walkDistance: number;
  numberOfTransfers: number;
  legs: LegDto[];
}

@Service()
export class PlannerService {
  private readonly api = inject(DigitransitApi);

  // Options de trajet au départ immédiat, de la plus tôt à la plus tard
  plan(origin: Place, destination: Place): Observable<Itinerary[]> {
    return this.api
      .query<{ planConnection: { edges: { node: ItineraryDto }[] } }>(PLAN_QUERY, {
        origin: toLocation(origin),
        destination: toLocation(destination),
        first: ITINERARY_COUNT,
      })
      .pipe(
        map(({ planConnection }) =>
          planConnection.edges.map(({ node }) => withPlaceNames(toItinerary(node), origin, destination))
        )
      );
  }
}

function toLocation(point: LatLon) {
  return { location: { coordinate: { latitude: point.lat, longitude: point.lon } } };
}

function toItinerary(dto: ItineraryDto): Itinerary {
  return {
    start: Date.parse(dto.start),
    end: Date.parse(dto.end),
    duration: dto.duration,
    walkDistance: Math.round(dto.walkDistance),
    transfers: dto.numberOfTransfers,
    legs: dto.legs.map(toLeg),
  };
}

// Digitransit nomme « Origin » / « Destination » les extrémités qui ne sont pas des arrêts : on remet les noms choisis
function withPlaceNames(itinerary: Itinerary, origin: Place, destination: Place): Itinerary {
  const legs = itinerary.legs;
  const first = legs[0];
  const last = legs[legs.length - 1];
  if (first && !first.from.stopId) first.from.name = origin.label;
  if (last && !last.to.stopId) last.to.name = destination.label;
  return itinerary;
}

function toLeg(dto: LegDto): Leg {
  const start = Date.parse(dto.start.estimated?.time ?? dto.start.scheduledTime);
  return {
    mode: dto.mode,
    start,
    end: Date.parse(dto.end.estimated?.time ?? dto.end.scheduledTime),
    delaySeconds: Math.round((start - Date.parse(dto.start.scheduledTime)) / 1000),
    realtime: dto.realTime,
    duration: dto.duration,
    distance: Math.round(dto.distance),
    from: toLegPlace(dto.from),
    to: toLegPlace(dto.to),
    line: dto.route
      ? {
          gtfsId: dto.route.gtfsId,
          shortName: dto.route.shortName ?? '',
          longName: dto.route.longName ?? '',
          mode: dto.route.mode,
        }
      : undefined,
    headsign: dto.headsign ?? undefined,
    // +1 : l'arrêt de descente
    stopCount: dto.route ? (dto.intermediateStops?.length ?? 0) + 1 : 0,
    path: dto.legGeometry ? decodePolyline(dto.legGeometry.points) : [],
  };
}

function toLegPlace(dto: LegPlaceDto): LegPlace {
  return {
    name: dto.name,
    stopId: dto.stop?.gtfsId,
    platform: dto.stop?.platformCode ?? undefined,
  };
}
