import L from 'leaflet';
import 'leaflet.vectorgrid';

// leaflet.vectorgrid 1.3 n'est pas compatible avec la gestion des clics de Leaflet 1.9
// (L.DomEvent.fakeStop supprimé, getLatLng() vide sur les points des tuiles).
// On redéfinit donc le clic des tuiles canvas pour émettre 'click' directement
// sur l'objet cliqué ; l'événement remonte ensuite jusqu'à la couche vectorGrid.
// `latlng` est la position du point (arrêt) et non celle du clic, qui peut tomber à côté du pictogramme.
L.Canvas.Tile.include({
  _onClick(this: any, e: MouseEvent) {
    if (e.type !== 'click') return;

    const point = this._map.mouseEventToLayerPoint(e).subtract(this.getOffset());
    const clicked = Object.values<any>(this._layers).find(
      (layer) => layer.options.interactive && layer._containsPoint(point)
    );

    if (clicked) {
      L.DomEvent.stopPropagation(e);
      const latlng = this._map.layerPointToLatLng(clicked._point.add(this.getOffset()));
      clicked.fire('click', { latlng, originalEvent: e }, true);
    }
  },
});

// Survol : même problème que le clic (Leaflet cherche l'objet survolé dans une liste que vectorgrid
// ne remplit pas). On émet donc nous-mêmes 'mouseover' / 'mouseout' sur le point survolé,
// avec `latlng` = position du point, et on affiche le curseur « main » au-dessus d'un arrêt.
L.Canvas.Tile.include({
  _onMouseMove(this: any, e: MouseEvent) {
    if (!this._map || this._map.dragging.moving() || this._map._animatingZoom) return;

    const point = this._map.mouseEventToLayerPoint(e).subtract(this.getOffset());
    const hovered =
      Object.values<any>(this._layers).find((layer) => layer.options.interactive && layer._containsPoint(point)) ?? null;
    if (hovered === this._hoveredLayer) return;

    this._handleMouseOut(e);
    if (hovered) {
      const latlng = this._map.layerPointToLatLng(hovered._point.add(this.getOffset()));
      hovered.fire('mouseover', { latlng, originalEvent: e }, true);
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

// Leaflet 1.9 : pendant un flyTo, les couches de tuiles passent _noPrune à true et ne le
// remettent jamais à false. Les tuiles des anciens niveaux de zoom restent alors affichées,
// agrandies ou réduites (gros cercles flous). On relance le nettoyage à la fin du mouvement.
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

// Les tuiles canvas de vectorgrid font 256 × 256 pixels physiques : sur un écran haute densité
// (Retina, devicePixelRatio 2) le navigateur les étire et tout ce qui y est dessiné devient flou.
// On agrandit le canvas d'autant et on met le contexte à l'échelle : le dessin reste en pixels CSS.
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
