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

export default L;
