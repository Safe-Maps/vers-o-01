import { useEffect } from 'react';
import L from 'leaflet';
import { Circle, CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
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

function densityColor(occurrence: Occurrence, visibleOccurrences: Occurrence[]): string {
  const nearbyCount = visibleOccurrences.filter((other) =>
    Math.hypot((other.lat - occurrence.lat) * 1.1, other.lng - occurrence.lng) < 0.012,
  ).length;
  if (nearbyCount >= 5) return '#d95454';
  if (nearbyCount >= 4) return '#ef9654';
  if (nearbyCount >= 2) return '#e9bd57';
  return '#3bbb8a';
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
    <MapContainer center={defaultCenter} zoom={13} zoomControl={false} className="map-canvas">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitRoute origin={origin} destination={destination} />
      <MapClick onSelectArea={onSelectArea} />
      <MapZoomEvents origin={origin} destination={destination} />

      {heatmapVisible && visibleOccurrences.map((occurrence) => (
        <Circle
          key={`glow-${occurrence.id}`}
          center={[occurrence.lat, occurrence.lng]}
          radius={260}
          pathOptions={{
            color: densityColor(occurrence, visibleOccurrences),
            fillColor: densityColor(occurrence, visibleOccurrences),
            fillOpacity: 0.13,
            opacity: 0.12,
            weight: 1,
          }}
        />
      ))}
      {heatmapVisible && visibleOccurrences.map((occurrence) => (
        <CircleMarker
          key={occurrence.id}
          center={[occurrence.lat, occurrence.lng]}
          radius={5}
          pathOptions={{
            color: '#ffffff',
            weight: 1,
            fillColor: densityColor(occurrence, visibleOccurrences),
            fillOpacity: 0.9,
          }}
          eventHandlers={{
            click: () => onSelectArea(occurrence.lat, occurrence.lng),
          }}
        >
          <Tooltip direction="top" offset={[0, -4]}>
            {occurrence.category} · {new Date(occurrence.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · simulated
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
