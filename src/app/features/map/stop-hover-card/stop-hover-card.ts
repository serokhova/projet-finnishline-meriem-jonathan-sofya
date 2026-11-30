import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { combineLatest, map, startWith, switchMap } from 'rxjs';
import { LineSummary } from '../../../core/models/line';
import { Stop } from '../../../core/models/stop';
import { StopsService } from '../../../core/services/stops-service';
import { modeColor, modeIcon, modeLabel } from '../../../shared/constants/transport-modes';

// Au-delà, les numéros de ligne sont résumés par « +N » (les grandes gares en ont plusieurs dizaines)
const MAX_LINES_SHOWN = 12;

interface ModeGroup {
  mode: string;
  icon: string | null;
  label: string;
  color: string;
  lines: LineSummary[];
}

// Carte affichée au survol d'un arrêt : son nom et les lignes qui le desservent, regroupées par mode
@Component({
  selector: 'app-stop-hover-card',
  templateUrl: './stop-hover-card.html',
  styleUrl: './stop-hover-card.scss',
})
export class StopHoverCard {
  private readonly stopsService = inject(StopsService);

  readonly stop = input.required<Stop>();
  // Arrêts au même emplacement : leurs lignes sont ajoutées (ex. bus + trams au même poteau)
  readonly colocated = input<Stop[]>([]);

  private readonly stopIds = computed(() => [this.stop(), ...this.colocated()].map((stop) => stop.gtfsId));

  // null pendant le chargement
  private readonly lines = toSignal(
    toObservable(this.stopIds).pipe(
      switchMap((ids) =>
        combineLatest(ids.map((id) => this.stopsService.getStopLines(id))).pipe(
          map((perStop) => dedupeLines(perStop.flat())),
          startWith(null)
        )
      )
    ),
    { initialValue: null }
  );

  protected readonly loading = computed(() => this.lines() === null);

  protected readonly groups = computed<ModeGroup[]>(() => {
    const groups = new Map<string, ModeGroup>();
    let shown = 0;
    for (const line of this.lines() ?? []) {
      if (shown++ >= MAX_LINES_SHOWN) break;
      const group = groups.get(line.mode) ?? {
        mode: line.mode,
        icon: modeIcon(line.mode),
        label: modeLabel(line.mode),
        color: modeColor(line.mode),
        lines: [],
      };
      group.lines.push(line);
      groups.set(line.mode, group);
    }
    return [...groups.values()];
  });

  protected readonly hiddenCount = computed(() => Math.max(0, (this.lines()?.length ?? 0) - MAX_LINES_SHOWN));
}

// Une ligne qui dessert deux arrêts du même emplacement n'apparaît qu'une fois
function dedupeLines(lines: LineSummary[]): LineSummary[] {
  return [...new Map(lines.map((line) => [line.gtfsId, line])).values()];
}
