import L from 'leaflet';
import 'leaflet.vectorgrid';

// Objets sous le pointeur. Plusieurs arrêts peuvent partager exactement le même emplacement
// (ex. Snellmaninkatu : quai de bus et quai de tram au même poteau) : leurs pictogrammes sont superposés
// et seul le dernier dessiné est visible. On retient donc celui du dessus (`top`), pour que le clic
// corresponde à l'icône affichée, et on renvoie les autres arrêts du même point (`colocated`).
function stopsUnderPointer(tile: any, point: L.Point): { top: any; colocated: unknown[] } | null {
  const hits = Object.values<any>(tile._layers).filter(
    (layer) => layer.options.interactive && layer._containsPoint(point)
  );
  const top = hits.at(-1);
  if (!top) return null;

  const colocated = hits
    .filter((layer) => layer !== top && layer._point.equals(top._point))
    .map((layer) => layer.properties)
    .filter((properties) => properties.gtfsId !== top.properties.gtfsId);
  return { top, colocated };
}

L.Canvas.Tile.include({
  _onClick(this: any, e: MouseEvent) {
    if (e.type !== 'click') return;

    const point = this._map.mouseEventToLayerPoint(e).subtract(this.getOffset());
    const hit = stopsUnderPointer(this, point);

    if (hit) {
      L.DomEvent.stopPropagation(e);
      const latlng = this._map.layerPointToLatLng(hit.top._point.add(this.getOffset()));
      hit.top.fire('click', { latlng, colocated: hit.colocated, originalEvent: e }, true);
    }
  },
});

L.Canvas.Tile.include({
  _onMouseMove(this: any, e: MouseEvent) {
    if (!this._map || this._map.dragging.moving() || this._map._animatingZoom) return;

    const point = this._map.mouseEventToLayerPoint(e).subtract(this.getOffset());
    const hit = stopsUnderPointer(this, point);
    const hovered = hit?.top ?? null;
    if (hovered === this._hoveredLayer) return;

    this._handleMouseOut(e);
    if (hit) {
      const latlng = this._map.layerPointToLatLng(hovered._point.add(this.getOffset()));
      hovered.fire('mouseover', { latlng, colocated: hit.colocated, originalEvent: e }, true);
      this._hoveredLayer = hovered;
      this._container.style.cursor = 'pointer';
    }
  },

  _handleMouseOut(this: any, e: MouseEvent) {
    if (this._hoveredLayer) {
      this._hoveredLayer.fire('mouseout', { originalEvent: e }, true);
      this._hoveredLayer = null;
    }
    this._container.style.cursor = '';
  },
});

const originalOnMoveEnd = (L.GridLayer.prototype as any)._onMoveEnd;
L.GridLayer.include({
  _onMoveEnd(this: any) {
    originalOnMoveEnd.call(this);
    if (this._map && !this._map._animatingZoom) {
      this._noPrune = false;
      this._pruneTiles();
    }
  },
});

const originalTileInitialize = (L.Canvas as any).Tile.prototype.initialize;
(L.Canvas as any).Tile.include({
  initialize(this: any, tileCoord: L.Point, tileSize: L.Point, options: unknown) {
    originalTileInitialize.call(this, tileCoord, tileSize, options);

    const ratio = window.devicePixelRatio || 1;
    if (ratio === 1) return;

    const canvas: HTMLCanvasElement = this._container;
    canvas.width = tileSize.x * ratio;
    canvas.height = tileSize.y * ratio;
    canvas.style.width = `${tileSize.x}px`;
    canvas.style.height = `${tileSize.y}px`;
    this._ctx.scale(ratio, ratio);
  },
});

export default L;
