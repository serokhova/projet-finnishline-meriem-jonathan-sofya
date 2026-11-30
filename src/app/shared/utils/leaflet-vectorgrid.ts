import L from 'leaflet';
import 'leaflet.vectorgrid';

// leaflet.vectorgrid 1.3 n'est pas compatible avec la gestion des clics de Leaflet 1.9
// (L.DomEvent.fakeStop supprimé, getLatLng() vide sur les points des tuiles).
// On redéfinit donc le clic des tuiles canvas pour émettre 'click' directement
// sur l'objet cliqué ; l'événement remonte ensuite jusqu'à la couche vectorGrid.
L.Canvas.Tile.include({
  _onClick(this: any, e: MouseEvent) {
    if (e.type !== 'click') return;

    const point = this._map.mouseEventToLayerPoint(e).subtract(this.getOffset());
    const clicked = Object.values<any>(this._layers).find(
      (layer) => layer.options.interactive && layer._containsPoint(point)
    );

    if (clicked) {
      L.DomEvent.stopPropagation(e);
      clicked.fire('click', { latlng: this._map.mouseEventToLatLng(e), originalEvent: e }, true);
    }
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

export default L;
