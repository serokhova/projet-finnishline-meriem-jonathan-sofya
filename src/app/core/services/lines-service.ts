import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DigitransitApi } from '../api/digitransit-api';
import { LatLon } from '../models/lat-lon';
import { Line, LinePattern, LineWithPatterns } from '../models/line';

const MAX_RESULTS = 25;

const SEARCH_LINES_QUERY = `
  query SearchLines($name: String!) {
    routes(name: $name) {
      gtfsId
      shortName
      longName
      mode
    }
  }
`;

// Itinéraire d'une ligne dans un sens : arrêts desservis et tracé
const PATTERN_FIELDS = `
  fragment PatternFields on Pattern {
    code
    directionId
    headsign
    stops {
      gtfsId
      name
      code
      platformCode
      lat
      lon
    }
    geometry {
      lat
      lon
    }
  }
`;

const LINE_QUERY = `
  query Line($id: String!) {
    route(id: $id) {
      gtfsId
      shortName
      longName
      mode
      agency {
        name
      }
      patterns {
        ...PatternFields
      }
    }
  }
  ${PATTERN_FIELDS}
`;

const PATTERN_QUERY = `
  query Pattern($code: String!) {
    pattern(id: $code) {
      ...PatternFields
    }
  }
  ${PATTERN_FIELDS}
`;

// Réponses brutes de l'API, converties en modèles de l'application
interface LineDto {
  gtfsId: string;
  shortName: string | null;
  longName: string | null;
  mode: string;
}

interface PatternDto {
  code: string;
  directionId: number;
  headsign: string | null;
  stops: { gtfsId: string; name: string; code: string | null; platformCode: string | null; lat: number; lon: number }[];
  geometry: LatLon[] | null;
}

interface LineWithPatternsDto extends LineDto {
  agency: { name: string } | null;
  patterns: PatternDto[];
}

@Service()
export class LinesService {
  private readonly api = inject(DigitransitApi);

  // Recherche par numéro (« 55 ») ou par nom (« Koskela »)
  searchLines(name: string): Observable<Line[]> {
    return this.api
      .query<{ routes: LineDto[] }>(SEARCH_LINES_QUERY, { name })
      .pipe(map(({ routes }) => sortByRelevance(routes.map(toLine), name).slice(0, MAX_RESULTS)));
  }

  // Parcours d'un itinéraire (ex. celui d'un passage cliqué dans la popup d'un arrêt) ; null s'il n'existe pas
  getPattern(code: string): Observable<LinePattern | null> {
    return this.api
      .query<{ pattern: PatternDto | null }>(PATTERN_QUERY, { code })
      .pipe(map(({ pattern }) => (pattern ? toPattern(pattern) : null)));
  }

  // null si la ligne n'existe pas
  getLine(id: string): Observable<LineWithPatterns | null> {
    return this.api
      .query<{ route: LineWithPatternsDto | null }>(LINE_QUERY, { id })
      .pipe(map(({ route }) => (route ? toLineWithPatterns(route) : null)));
  }
}

function toLine(dto: LineDto): Line {
  return {
    gtfsId: dto.gtfsId,
    shortName: dto.shortName ?? '',
    longName: dto.longName ?? '',
    mode: dto.mode,
  };
}

function toLineWithPatterns(dto: LineWithPatternsDto): LineWithPatterns {
  return {
    ...toLine(dto),
    agency: dto.agency?.name,
    // Les codes HSL se terminent par :01, :02… ; :01 est l'itinéraire principal de chaque sens
    patterns: dto.patterns.map(toPattern).sort((a, b) => a.code.localeCompare(b.code)),
  };
}

function toPattern(dto: PatternDto): LinePattern {
  return {
    code: dto.code,
    directionId: dto.directionId,
    headsign: dto.headsign ?? '',
    stops: dto.stops.map((stop) => ({
      gtfsId: stop.gtfsId,
      name: stop.name,
      code: stop.code ?? undefined,
      platform: stop.platformCode ?? undefined,
      lat: stop.lat,
      lon: stop.lon,
    })),
    geometry: dto.geometry ?? [],
  };
}

const LINE_ORDER = new Intl.Collator('en', { numeric: true });

// Numéro identique d'abord, puis numéro qui commence par la recherche, puis le reste ; ordre naturel ensuite
function sortByRelevance(lines: Line[], query: string): Line[] {
  const q = query.toLowerCase();
  const rank = (line: Line) => {
    const shortName = line.shortName.toLowerCase();
    return shortName === q ? 0 : shortName.startsWith(q) ? 1 : 2;
  };
  return [...lines].sort((a, b) => rank(a) - rank(b) || LINE_ORDER.compare(a.shortName, b.shortName));
}
