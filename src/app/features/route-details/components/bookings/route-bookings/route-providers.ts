import { RouteType } from "../../../../../models/route";

export type RouteMode = 'flight' | 'ground' | 'rental';

export interface RouteSearch {
  from: string;
  fromCoordinates: [number, number] | null;
  to: string;
  date: string | null; // 'YYYY-MM-DD'
  routeType: RouteType;
  rentTo: string | null;
  rentToCoordinates: [number, number] | null;
  rentUntilDate: string | null;
  adults: number;
}

export interface RouteProvider {
  id: string;
  label: string;
  modes: RouteMode[];
  /** Returns null when this provider can't build a usable link. */
  url: (s: RouteSearch) => string | null;
}

const slug = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const ROME2RIO_ROUTE: Record<string, string> = {
  flying: 'Fly',
  boat: 'Ferry',
  bus: 'Bus',
  train: 'Train'
};

const splitDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return { y: String(y), m: String(m), d: String(d) };
};

export const ROUTE_PROVIDERS: RouteProvider[] = [
  {
    id: 'google-flights',
    label: 'Search on Google Flights',
    modes: ['flight'],
    url: s => {
      const q = `Flights from ${s.from} to ${s.to}` + (s.date ? ` on ${s.date}` : '') + ' one way ' + (s.adults ? `for ${s.adults} persons` : '');
      return 'https://www.google.com/travel/flights?' + new URLSearchParams({ q });
    },
  },
  {
    id: '12go',
    label: 'Search on 12go.asia',
    modes: ['ground'],
    url: s =>
      `https://12go.asia/en/travel/${slug(s.from)}/${slug(s.to)}` +
      (s.date ? '?' + new URLSearchParams({ date: s.date }) : ''),
  },
  {
    id: 'rome2rio',
    label: 'Explore on Rome2Rio',
    modes: ['flight', 'ground'],
    url: s => {
      const name = (v: string) => encodeURIComponent(v.trim().replace(/\s+/g, '-'));
      const params = new URLSearchParams({
        accom_comparison: 'false',
        currency: 'EUR'
      });
      const route = s.routeType ? ROME2RIO_ROUTE[s.routeType] : undefined;
      if (route) params.set('route', route);
      if (s.date) params.set('departureDate', s.date);
      return `https://www.rome2rio.com/map/${name(s.from)}/${name(s.to)}?${params}`;
    },
  },
  {
    id: 'booking-cars',
    label: 'Rent a car on Booking.com',
    modes: ['rental'],
    url: s => {
      if (s.routeType !== 'driving' || !s.fromCoordinates) return null;
      // One-way rental: drop-off needs its own coordinates, otherwise skip rather than build a broken link
      if (s.rentTo && !s.rentToCoordinates) return null;

      const coord = (c: [number, number]) => `${c[0]},${c[1]}`;   // lat first, unlike Mapbox's [lng, lat]
      const dropName = s.rentTo ?? s.from;
      const dropCoords = s.rentToCoordinates ?? s.fromCoordinates;

      const p: Record<string, string> = {
        locationName: s.from,
        location: '',
        coordinates: coord(s.fromCoordinates),
        ftsType: 'C',
        dropLocation: '',
        dropLocationName: dropName,
        dropCoordinates: coord(dropCoords),
        dropFtsType: 'C',
        driversAge: '30',
      };

      if (s.date && s.rentUntilDate) {
        const pu = splitDate(s.date);
        const dr = splitDate(s.rentUntilDate);
        Object.assign(p, {
          puDay: pu.d, puMonth: pu.m, puYear: pu.y, puHour: '10', puMinute: '0',
          doDay: dr.d, doMonth: dr.m, doYear: dr.y, doHour: '10', doMinute: '0',
        });
      }

      return 'https://cars.booking.com/search-results?' + new URLSearchParams(p);
    }
  },
];