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

const occurrenceSeeds: Array<[number, string, number, number, Period, number]> = [
  [0, 'Robbery', -23.5508, -46.6381, 'evening', 20],
  [1, 'Vehicle theft', -23.5638, -46.6532, 'afternoon', 15],
  [2, 'Assault', -23.5483, -46.6351, 'night', 22],
  [3, 'Burglary', -23.5714, -46.6688, 'morning', 9],
  [4, 'Robbery', -23.5582, -46.6418, 'evening', 19],
  [5, 'Vehicle theft', -23.5855, -46.6572, 'afternoon', 16],
  [6, 'Other', -23.5419, -46.6409, 'morning', 10],
  [7, 'Assault', -23.5548, -46.6467, 'night', 23],
  [8, 'Robbery', -23.5688, -46.6961, 'evening', 21],
  [9, 'Burglary', -23.5781, -46.6862, 'night', 2],
  [10, 'Vehicle theft', -23.5741, -46.6899, 'afternoon', 14],
  [11, 'Robbery', -23.5628, -46.6672, 'evening', 20],
  [12, 'Other', -23.5912, -46.6411, 'morning', 8],
  [13, 'Assault', -23.5489, -46.6288, 'night', 0],
  [14, 'Robbery', -23.5574, -46.6326, 'evening', 18],
  [15, 'Vehicle theft', -23.5518, -46.6518, 'afternoon', 13],
  [16, 'Burglary', -23.5652, -46.6839, 'night', 3],
  [17, 'Robbery', -23.5809, -46.6605, 'evening', 19],
  [18, 'Assault', -23.5438, -46.6368, 'night', 1],
  [19, 'Other', -23.5732, -46.6521, 'afternoon', 16],
  [20, 'Vehicle theft', -23.5599, -46.6978, 'morning', 11],
  [21, 'Robbery', -23.5462, -46.6447, 'evening', 20],
  [22, 'Burglary', -23.5868, -46.6744, 'night', 4],
  [23, 'Assault', -23.5616, -46.6389, 'night', 23],
  [24, 'Other', -23.5827, -46.6487, 'morning', 9],
  [25, 'Vehicle theft', -23.5527, -46.6603, 'afternoon', 12],
  [26, 'Robbery', -23.5693, -46.6791, 'evening', 18],
  [27, 'Burglary', -23.5468, -46.6577, 'night', 2],
  [28, 'Assault', -23.5762, -46.6318, 'evening', 19],
  [29, 'Other', -23.5877, -46.6903, 'afternoon', 16],
  [30, 'Robbery', -23.5542, -46.6804, 'night', 22],
  [31, 'Vehicle theft', -23.5398, -46.6335, 'morning', 10],
  [32, 'Assault', -23.5662, -46.6507, 'evening', 18],
  [33, 'Burglary', -23.5901, -46.6681, 'night', 1],
  [34, 'Robbery', -23.5448, -46.6321, 'afternoon', 14],
  [35, 'Other', -23.5797, -46.6981, 'morning', 8],
];

export const occurrences: Occurrence[] = occurrenceSeeds.map(
  ([id, category, lat, lng, period, hour]) => ({
    id,
    category: category as Occurrence['category'],
    neighborhood: neighborhoodFor(lat, lng),
    lat,
    lng,
    period,
    hour,
    recordedAt: new Date(Date.UTC(2025, 9, (id % 28) + 1, hour)).toISOString(),
  }),
);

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
