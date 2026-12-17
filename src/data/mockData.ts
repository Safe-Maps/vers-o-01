import data from './ssp.json';
export const sourceMonth = data.month;
export const occurrences = data.occurrences as Occurrence[];
import type { Location, Occurrence, Period } from '../types';

export const locations: Location[] = [
  { id: 'paulista', name: 'Avenida Paulista', neighborhood: 'Bela Vista', lat: -23.5631, lng: -46.6544 },
  { id: 'ibirapuera', name: 'Parque Ibirapuera', neighborhood: 'Vila Mariana', lat: -23.5874, lng: -46.6576 },
  { id: 'se', name: 'Praça da Sé', neighborhood: 'Sé', lat: -23.5505, lng: -46.6333 },
  { id: 'pinheiros', name: 'Pinheiros', neighborhood: 'Pinheiros', lat: -23.5677, lng: -46.7011 },
  { id: 'vila-mariana', name: 'Vila Mariana', neighborhood: 'Vila Mariana', lat: -23.5893, lng: -46.6340 },
  { id: 'liberdade', name: 'Liberdade', neighborhood: 'Liberdade', lat: -23.5587, lng: -46.6359 },
  { id: 'faria-lima', name: 'Faria Lima', neighborhood: 'Itaim Bibi', lat: -23.5745, lng: -46.6890 },
  { id: 'centro', name: 'Centro Histórico', neighborhood: 'República', lat: -23.5454, lng: -46.6388 },
];

export const periods: Array<{ id: Period; label: string; range: string }> = [
  { id: 'morning', label: 'Morning', range: '6am – 12pm' },
  { id: 'afternoon', label: 'Afternoon', range: '12pm – 5pm' },
  { id: 'evening', label: 'Evening', range: '5pm – 9pm' },
  { id: 'night', label: 'Night', range: '9pm – 6am' },
];

export function neighborhoodFor(lat: number, lng: number): string {
  const nearest = locations.reduce((best, location) => {
    const distance = Math.hypot((location.lat - lat) * 1.1, location.lng - lng);
    return distance < best.distance ? { name: location.neighborhood, distance } : best;
  }, { name: 'São Paulo', distance: Number.POSITIVE_INFINITY });
  return nearest.name;
}
