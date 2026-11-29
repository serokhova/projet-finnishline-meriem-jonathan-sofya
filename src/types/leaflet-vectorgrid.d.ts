// Types minimaux pour leaflet.vectorgrid (le paquet n'en fournit pas)
import 'leaflet';

declare module 'leaflet' {
  interface VectorGridOptions extends GridLayerOptions {
    rendererFactory?: unknown;
    vectorTileLayerStyles?: Record<string, PathOptions | ((properties: any, zoom: number) => PathOptions | PathOptions[])>;
    interactive?: boolean;
    getFeatureId?: (feature: { properties: any }) => string | number;
  }

  namespace vectorGrid {
    function protobuf(url: string, options?: VectorGridOptions): GridLayer;
  }

  namespace Canvas {
    const Tile: { include(props: object): void };
  }

  namespace canvas {
    const tile: unknown;
  }
}
