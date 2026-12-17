import { occurrences } from '../data/mockData';
import type { Location, Period, Preference, RouteOption } from '../types';

const categoryWeight: Record<string, number> = {
  'Vehicle theft': 1.1,
  Robbery: 1.35,
  Assault: 1.5,
  Theft: 0.85,
  Other: 0.7,
};

const periodWeight: Record<Period, number> = {
  morning: 0.78,
  afternoon: 0.9,
  evening: 1.2,
  night: 1.42,
};

const routeDefinitions = [
  { id: 'fastest' as const, name: 'Fastest', descriptor: 'Quickest arrival', color: '#f5a65b', offset: 0.0007, minutes: 18, distance: 7.2, risk: 2.2 },
  { id: 'safest' as const, name: 'Safest', descriptor: 'Lower-risk streets', color: '#35d39a', offset: -0.0032, minutes: 24, distance: 8.5, risk: 0.4 },
  { id: 'balanced' as const, name: 'Balanced', descriptor: 'A little of both', color: '#72a9ff', offset: 0.0022, minutes: 21, distance: 7.9, risk: 1 },
];

function buildPath(origin: Location, destination: Location, offset: number): [number, number][] {
  const latDelta = destination.lat - origin.lat;
  const lngDelta = destination.lng - origin.lng;
  const length = Math.hypot(latDelta, lngDelta) || 1;
  const perpendicularLat = (-lngDelta / length) * offset;
  const perpendicularLng = (latDelta / length) * offset;
  const bends = [0, 0.25, 0.5, 0.76, 1];
  return bends.map((point, index) => {
    const bend = index === 1 || index === 3 ? 1 : index === 2 ? 0.35 : 0;
    return [
      origin.lat + latDelta * point + perpendicularLat * bend,
      origin.lng + lngDelta * point + perpendicularLng * bend,
    ];
  });
}

function distanceToSegmentKm(
  point: [number, number],
  start: [number, number],
  end: [number, number],
): number {
  const latitudeScale = 111;
  const longitudeScale = 111 * Math.cos((point[0] * Math.PI) / 180);
  const px = point[1] * longitudeScale;
  const py = point[0] * latitudeScale;
  const ax = start[1] * longitudeScale;
  const ay = start[0] * latitudeScale;
  const bx = end[1] * longitudeScale;
  const by = end[0] * latitudeScale;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function calculateRisk(path: [number, number][], period: Period, routeMultiplier: number): number {
  const corridor = occurrences.reduce((risk, occurrence) => {
    const point: [number, number] = [occurrence.lat, occurrence.lng];
    const distance = path.slice(1).reduce((nearest, end, index) => {
      return Math.min(nearest, distanceToSegmentKm(point, path[index], end));
    }, Number.POSITIVE_INFINITY);
    if (distance > 0.55) return risk;
    const proximity = Math.max(0, 1 - distance / 0.55);
    const timeFactor = occurrence.period === period ? 1.35 : 0.72;
    return risk + categoryWeight[occurrence.category] * proximity * timeFactor;
  }, 0);
  return corridor * periodWeight[period] * routeMultiplier;
}

function getRiskLabel(score: number): RouteOption['riskLabel'] {
  if (score >= 82) return 'Low';
  if (score >= 62) return 'Moderate';
  return 'Elevated';
}

export function calculateRoutes(origin: Location, destination: Location, period: Period): RouteOption[] {
  return routeDefinitions.map((route) => {
    const coordinates = buildPath(origin, destination, route.offset);
    const risk = calculateRisk(coordinates, period, route.risk);
    const safetyScore = Math.max(28, Math.min(96, Math.round(100 - 15 * Math.log1p(risk / 8))));
    const highRiskNeighborhoods = occurrences.filter((occurrence) => {
      if (occurrence.period !== period) return false;
      if (categoryWeight[occurrence.category] < 1.2) return false;
      const point: [number, number] = [occurrence.lat, occurrence.lng];
      return coordinates.slice(1).some((end, index) =>
        distanceToSegmentKm(point, coordinates[index], end) < 0.32,
      );
    }).map((occurrence) => occurrence.neighborhood);
    const highRiskAreas = new Set(highRiskNeighborhoods).size;
    const actualDistance = Math.hypot(destination.lat - origin.lat, destination.lng - origin.lng) * 111;
    const scale = Math.max(0.58, Math.min(1.45, actualDistance / 4.1));
    const minutes = Math.max(8, Math.round(route.minutes * scale));
    const distanceKm = Math.max(1.3, Number((route.distance * scale).toFixed(1)));
    const timeNote: Record<Period, string> = {
      morning: 'Quieter morning patterns in the selected corridor.',
      afternoon: 'Daytime activity is reflected in this comparison.',
      evening: 'Evening activity increases the estimated corridor risk.',
      night: 'Nighttime patterns are weighted more heavily in this estimate.',
    };
    return {
      id: route.id,
      name: route.name,
      descriptor: route.descriptor,
      color: route.color,
      coordinates,
      minutes,
      distanceKm,
      safetyScore,
      riskLabel: getRiskLabel(safetyScore),
      highRiskAreas,
      summary: `${timeNote[period]} ${highRiskAreas} higher-risk ${highRiskAreas === 1 ? 'area' : 'areas'} near this route.`,
      simulatedRisk: Number(risk.toFixed(1)),
    };
  });
}

export function recommendedRoute(routes: RouteOption[], preference: Preference): RouteOption {
  if (preference === 'balanced') {
    return routes.find((route) => route.id === 'balanced') ?? routes[0];
  }
  if (preference === 'speed') {
    return routes.reduce((fastest, route) => route.minutes < fastest.minutes ? route : fastest, routes[0]);
  }
  return routes.reduce((safest, route) => route.safetyScore > safest.safetyScore ? route : safest, routes[0]);
}
