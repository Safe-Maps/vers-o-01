export type Period = 'morning' | 'afternoon' | 'evening' | 'night';
export type Category =
  | 'Vehicle theft'
  | 'Robbery'
  | 'Assault'
  | 'Burglary'
  | 'Other';
export type Preference = 'safety' | 'balanced' | 'speed';
export type RouteId = 'fastest' | 'safest' | 'balanced';

export interface Location {
  id: string;
  name: string;
  neighborhood: string;
  lat: number;
  lng: number;
}

export interface Occurrence {
  id: number;
  category: Category;
  neighborhood: string;
  lat: number;
  lng: number;
  period: Period;
  hour: number;
  recordedAt: string;
}

export interface RouteOption {
  id: RouteId;
  name: string;
  descriptor: string;
  color: string;
  coordinates: [number, number][];
  minutes: number;
  distanceKm: number;
  safetyScore: number;
  riskLabel: 'Low' | 'Moderate' | 'Elevated';
  highRiskAreas: number;
  summary: string;
  simulatedRisk: number;
}
