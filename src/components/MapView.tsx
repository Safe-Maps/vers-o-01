import { useEffect } from 'react';
import L from 'leaflet';
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import type { Location, Occurrence, RouteOption } from '../types';

interface MapViewProps {
  origin: Location;
  destination: Location;
  routes: RouteOption[];
  selectedRouteId: RouteOption['id'];
  occurrences: Occurrence[];
  heatmapVisible: boolean;
  onSelectRoute: (routeId: RouteOption['id']) => void;
  onSelectArea: (lat: number, lng: number) => void;
}

function FitRoute({ origin, destination }: Pick<MapViewProps, 'origin' | 'destination'>) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(
      [
        [origin.lat, origin.lng],
        [destination.lat, destination.lng],
      ],
      { padding: [85, 85], maxZoom: 14, animate: true },
    );
  }, [destination.lat, destination.lng, map, origin.lat, origin.lng]);
  return null;
}

function MapClick({ onSelectArea }: Pick<MapViewProps, 'onSelectArea'>) {
  useMapEvents({
    click(event) {
      onSelectArea(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function MapZoomEvents({ origin, destination }: Pick<MapViewProps, 'origin' | 'destination'>) {
  const map = useMap();
  useEffect(() => {
    const zoomIn = () => map.zoomIn();
    const zoomOut = () => map.zoomOut();
    const centerRoute = () => map.fitBounds(
      [[origin.lat, origin.lng], [destination.lat, destination.lng]],
      { padding: [85, 85], maxZoom: 14, animate: true },
    );
    window.addEventListener('saferoute-zoom-in', zoomIn);
    window.addEventListener('saferoute-zoom-out', zoomOut);
    window.addEventListener('saferoute-center-map', centerRoute);
    return () => {
      window.removeEventListener('saferoute-zoom-in', zoomIn);
      window.removeEventListener('saferoute-zoom-out', zoomOut);
      window.removeEventListener('saferoute-center-map', centerRoute);
    };
  }, [destination.lat, destination.lng, map, origin.lat, origin.lng]);
  return null;
}

function locationIcon(label: string, type: 'origin' | 'destination') {
  return L.divIcon({
    className: 'location-marker-wrap',
    html: `<div class="location-marker ${type}"><span></span><b>${label}</b></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function HeatLayer({ points }: { points: Occurrence[] }) {
  const map = useMap();
  useEffect(() => {
    // Sum overlapping kernels before applying the frequency palette.
    const palette = document.createElement('canvas');
    palette.width = 256;
    palette.height = 1;
    const brush = palette.getContext('2d')!;
    const colors = brush.createLinearGradient(0, 0, 255, 0);
    colors.addColorStop(0, 'transparent');
    colors.addColorStop(.18, '#5636ce80');
    colors.addColorStop(.4, '#c333c4aa');
    colors.addColorStop(.7, '#ff7043bf');
    colors.addColorStop(1, '#ff182fd9');
    brush.fillStyle = colors;
    brush.fillRect(0, 0, 256, 1);
    const lut = new Uint32Array(brush.getImageData(0, 0, 256, 1).data.buffer);
    lut[0] = 0;

    class DensityGrid extends L.GridLayer {
      createTile(coords: L.Coords) {
        const tile = document.createElement('canvas');
        const size = this.getTileSize().x;
        tile.width = tile.height = size;
        const ctx = tile.getContext('2d')!;
        // Include points beyond tile edges so the gradient stays seamless.
        const radius = Math.min(220, Math.max(12, 52 * 2 ** (coords.z - 14)));
        ctx.globalCompositeOperation = 'lighter';
        for (const point of points) {
          const projected = map.project([point.lat, point.lng], coords.z);
          const x = projected.x - coords.x * size;
          const y = projected.y - coords.y * size;
          if (x < -radius || x > size + radius || y < -radius || y > size + radius) continue;
          const kernel = ctx.createRadialGradient(x, y, 0, x, y, radius);
          kernel.addColorStop(0, 'rgba(0,0,0,.19)');
          kernel.addColorStop(.35, 'rgba(0,0,0,.09)');
          kernel.addColorStop(1, 'transparent');
          ctx.fillStyle = kernel;
          ctx.fillRect(0, 0, size, size);
        }
        const frame = ctx.getImageData(0, 0, size, size);
        const pixels = new Uint32Array(frame.data.buffer);
        for (let i = 0; i < pixels.length; i++) pixels[i] = lut[frame.data[i * 4 + 3]];
        ctx.putImageData(frame, 0, 0);
        return tile;
      }
    }
    const layer = new DensityGrid({ zIndex: 3, noWrap: true }).addTo(map);
    return () => { layer.remove(); };
  }, [map, points]);
  return null;
}
export default function MapView({
  origin,
  destination,
  routes,
  selectedRouteId,
  occurrences: visibleOccurrences,
  heatmapVisible,
  onSelectRoute,
  onSelectArea,
}: MapViewProps) {
  const defaultCenter: [number, number] = [-23.565, -46.652];

  return (
    <MapContainer center={defaultCenter} zoom={13} zoomControl={false} className={heatmapVisible ? 'map-canvas heat-active' : 'map-canvas'}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitRoute origin={origin} destination={destination} />
      <MapClick onSelectArea={onSelectArea} />
      <MapZoomEvents origin={origin} destination={destination} />

      {heatmapVisible && <HeatLayer points={visibleOccurrences} />}
      {heatmapVisible && visibleOccurrences.length < 500 && visibleOccurrences.map((occurrence) => (
        <CircleMarker
          key={occurrence.id} bubblingMouseEvents={false}
          center={[occurrence.lat, occurrence.lng]}
          radius={3}
          pathOptions={{
            color: '#ffffff',
            weight: 1,
            fillColor: '#261935',
            fillOpacity: 0.9,
          }}
          eventHandlers={{
            click: () => onSelectArea(occurrence.lat, occurrence.lng),
          }}
        >
          <Tooltip direction="top" offset={[0, -4]}>
            {occurrence.category} · {new Date(occurrence.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })} · SSP-SP
          </Tooltip>
        </CircleMarker>
      ))}

      {routes.map((route) => {
        const selected = route.id === selectedRouteId;
        const coordinates = route.coordinates;
        return (
          <Polyline
            key={route.id}
            positions={coordinates}
            pathOptions={{
              color: route.color,
              weight: selected ? 7 : 4,
              opacity: selected ? 0.96 : 0.5,
              lineCap: 'round',
              lineJoin: 'round',
            }}
            eventHandlers={{ click: () => onSelectRoute(route.id) }}
          >
            {selected && <Tooltip permanent direction="center" className="route-map-label">{route.name} route</Tooltip>}
          </Polyline>
        );
      })}

      <Marker position={[origin.lat, origin.lng]} icon={locationIcon('A', 'origin')} zIndexOffset={800} />
      <Marker position={[destination.lat, destination.lng]} icon={locationIcon('B', 'destination')} zIndexOffset={800} />

    </MapContainer>
  );
}
