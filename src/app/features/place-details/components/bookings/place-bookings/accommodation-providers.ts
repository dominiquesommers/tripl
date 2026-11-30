export interface StaySearch {
  query: string;              // "Nongkhiao-Tai, Thailand"
  checkIn: string | null;     // 'YYYY-MM-DD'
  checkOut: string | null;    // 'YYYY-MM-DD'
  nights: number | null;
  adults: number;
  agodaCityId?: number | null;
  tripCityId?: number | null;
}

export interface AccommodationProvider {
  id: string;
  label: string;
  /** Returns null when this provider can't build a usable link for the search. */
  url: (s: StaySearch) => string | null;
}

export const ACCOMMODATION_PROVIDERS: AccommodationProvider[] = [
  {
    id: 'booking',
    label: 'Search on Booking.com',
    url: s => {
      const p: Record<string, string> = {
        ss: s.query,
        group_adults: String(s.adults),
        no_rooms: '1',
        group_children: '0',
      };
      if (s.checkIn && s.checkOut) {
        p['checkin'] = s.checkIn;
        p['checkout'] = s.checkOut;
      }
      return 'https://www.booking.com/searchresults.html?' + new URLSearchParams(p);
    },
  },
  {
    id: 'agoda',
    label: 'Search on Agoda',
    url: s => {
      if (!s.agodaCityId) return null;
      const p: Record<string, string> = {
        city: String(s.agodaCityId),
        rooms: '1',
        adults: String(s.adults),
        children: '0',
      };
      if (s.checkIn && s.nights) {
        p['checkIn'] = s.checkIn;
        p['los'] = String(s.nights);
      }
      return 'https://www.agoda.com/search?' + new URLSearchParams(p);
    },
  },
  {
    id: 'trip',
    label: 'Search on Trip.com',
    url: s => {
      if (!s.tripCityId) return null;
      const p: Record<string, string> = {
        city: String(s.tripCityId),
        adult: String(s.adults),
        children: '0',
        crn: '1',
      };
      if (s.checkIn && s.checkOut) {
        p['checkIn'] = s.checkIn;
        p['checkOut'] = s.checkOut;
      }
      return 'https://www.trip.com/hotels/list?' + new URLSearchParams(p);
    },
  },
];