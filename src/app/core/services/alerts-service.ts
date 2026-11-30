import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DigitransitApi } from '../api/digitransit-api';
import { AlertSeverity, TrafficAlert } from '../models/alert';
import { LineSummary } from '../models/line';
import { Stop } from '../models/stop';

const ALERTS_QUERY = `
  query Alerts {
    alerts {
      id
      alertHeaderTextTranslations {
        language
        text
      }
      alertDescriptionTextTranslations {
        language
        text
      }
      alertSeverityLevel
      alertEffect
      alertUrl
      effectiveStartDate
      effectiveEndDate
      entities {
        __typename
        ... on Route {
          gtfsId
          shortName
          mode
        }
        ... on Stop {
          gtfsId
          name
          code
          vehicleMode
        }
      }
    }
  }
`;

// Réponses brutes de l'API
interface TranslationDto {
  language: string | null;
  text: string;
}

type EntityDto =
  | { __typename: 'Route'; gtfsId: string; shortName: string | null; mode: string }
  | { __typename: 'Stop'; gtfsId: string; name: string; code: string | null; vehicleMode: string | null }
  | { __typename: string };

interface AlertDto {
  id: string;
  alertHeaderTextTranslations: TranslationDto[];
  alertDescriptionTextTranslations: TranslationDto[];
  alertSeverityLevel: AlertSeverity | null;
  alertEffect: string | null;
  alertUrl: string | null;
  effectiveStartDate: number;
  effectiveEndDate: number;
  entities: EntityDto[] | null;
}

// Effets GTFS-RT qui n'apportent aucune information à l'utilisateur
const VAGUE_EFFECTS = ['OTHER_EFFECT', 'UNKNOWN_EFFECT', 'NO_EFFECT'];

const SEVERITY_ORDER: Record<string, number> = { SEVERE: 0, WARNING: 1, INFO: 2 };

@Service()
export class AlertsService {
  private readonly api = inject(DigitransitApi);

  // Perturbations en cours ou annoncées, les plus graves puis les plus proches en premier
  getAlerts(): Observable<TrafficAlert[]> {
    return this.api.query<{ alerts: AlertDto[] }>(ALERTS_QUERY).pipe(
      map(({ alerts }) =>
        alerts
          .map(toAlert)
          .sort((a, b) => severityRank(a) - severityRank(b) || a.start - b.start)
      )
    );
  }
}

function toAlert(dto: AlertDto): TrafficAlert {
  const entities = dto.entities ?? [];
  const lines = entities.filter(isRoute).map(
    (route): LineSummary => ({ gtfsId: route.gtfsId, shortName: route.shortName ?? '', mode: route.mode })
  );
  const stops = entities.filter(isStop).map(
    (stop): Stop => ({ gtfsId: stop.gtfsId, name: stop.name, code: stop.code ?? undefined, type: stop.vehicleMode ?? undefined })
  );

  return {
    id: dto.id,
    header: inEnglish(dto.alertHeaderTextTranslations),
    description: inEnglish(dto.alertDescriptionTextTranslations),
    severity: dto.alertSeverityLevel ?? 'UNKNOWN_SEVERITY',
    effect: dto.alertEffect && !VAGUE_EFFECTS.includes(dto.alertEffect) ? humanize(dto.alertEffect) : undefined,
    url: dto.alertUrl ?? undefined,
    start: dto.effectiveStartDate,
    end: dto.effectiveEndDate,
    modes: [...new Set([...lines.map((line) => line.mode), ...stops.flatMap((stop) => stop.type ?? [])])],
    lines: dedupe(lines).sort((a, b) => LINE_ORDER.compare(a.shortName, b.shortName)),
    // Les deux quais d'un même arrêt portent le même nom : on n'affiche le nom qu'une fois
    stops: [...new Map(stops.map((stop) => [stop.name, stop])).values()],
  };
}

function isRoute(entity: EntityDto): entity is Extract<EntityDto, { __typename: 'Route' }> {
  return entity.__typename === 'Route';
}

function isStop(entity: EntityDto): entity is Extract<EntityDto, { __typename: 'Stop' }> {
  return entity.__typename === 'Stop';
}

// Les textes HSL existent en finnois, suédois et anglais : anglais si possible, sinon finnois
function inEnglish(translations: TranslationDto[]): string {
  const find = (language: string) => translations.find((t) => t.language === language)?.text;
  return find('en') ?? find('fi') ?? translations[0]?.text ?? '';
}

// « MODIFIED_SERVICE » → « Modified service »
function humanize(value: string): string {
  const words = value.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function dedupe<T extends { gtfsId: string }>(items: T[]): T[] {
  return [...new Map(items.map((item) => [item.gtfsId, item])).values()];
}

function severityRank(alert: TrafficAlert): number {
  return SEVERITY_ORDER[alert.severity] ?? 3;
}

const LINE_ORDER = new Intl.Collator('en', { numeric: true });
