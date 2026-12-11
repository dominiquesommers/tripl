import {computed, signal} from '@angular/core';
import { Visit } from './visit';
import { Route } from './route';
import { TripService } from '../services/trip';
import {CostBreakdown, CostComparison} from './cost';
import { parseUTCDate, parseUTCDateTime, daysBetween, formatDate } from '../utils/dates';


export interface ITraverse {
  id?: string;
  source_visit_id: string;
  target_visit_id: string;
  route_id: string;
  priority: number;
  is_overnight?: boolean;
  rent_until?: string | null
  includes_accommodation?: boolean;
  plan_id: string;
  cost?: number | null;
  booked_days?: number | null;
}


export type NewTraverse = Omit<ITraverse, 'id'>;
export type UpdateTraverse = Partial<Pick<ITraverse, 'priority' | 'rent_until' | 'includes_accommodation' | 'cost' | 'booked_days' | 'is_overnight'>>;

// Define distribution types/weights (fractions adding up to 1.0)
interface CostDistribution {
  transport: number;
  accommodation: number;
  food: number;
  activities: number;
  miscellaneous: number;
}

const ROUTE_DISTRIBUTIONS: Record<string, CostDistribution> = {
  boat: { transport: 0.25, accommodation: 0.25, food: 0.25, activities: 0.25, miscellaneous: 0 },
  train: { transport: 0.4, accommodation: 0.4, food: 0.2, activities: 0, miscellaneous: 0 },
  bus: { transport: 0.4, accommodation: 0.4, food: 0.2, activities: 0, miscellaneous: 0 },
  flying: { transport: 0.4, accommodation: 0.4, food: 0.2, activities: 0, miscellaneous: 0 },
  default: { transport: 1.0, accommodation: 0, food: 0, activities: 0, miscellaneous: 0 }
};

const TOUR_ACCOMMODATION_SHARE = 0.5;
const DAY_MS = 86_400_000;

interface TourParts {
  total: number;
  accommodation: number;
  other: number;
}

interface TourSummary {
  days: number;
  nights: number;
  includesAccommodation: boolean;
  est: TourParts;
  act: TourParts;
  proj: TourParts;
}

export class Traverse {
  id: string;
  source_visit_id!: string;
  target_visit_id!: string;
  route_id!: string;
  plan_id!: string;
  priority = signal<number>(0);
  is_overnight = signal<boolean>(false);
  rent_until = signal<string | null>(null);
  includes_accommodation = signal<boolean>(false);
  cost = signal<number | null>(null);
  booked_days = signal<number | null>(null);

  readonly rentUntilVisit = computed((): Visit | null => {
    const rentUntil = this.rent_until();
    if (!rentUntil) return null;
    return this.tripService.plan()?.visits().get(rentUntil)!;
  });

  readonly rentUntilDangling = computed(() => {
    const rentUntil = this.rent_until();
    if (!rentUntil || !this.inItinerary()) return false;
    const plan = this.tripService.plan();
    return !plan?.itinerary().some(v => v.id === rentUntil);
  });

  readonly activeRentalSources = computed<Traverse[]>(() => {
    const plan = this.tripService.plan();
    if (!plan) return [];
    const itinerary = plan.itinerary();
    let activeRentals: Traverse[] = [];

    for (const visit of itinerary) {
      const traverse = visit.nextTraverse();
      if (!traverse) continue;

      // 1. If this traverse starts a new rental, add it first
      if (traverse.rent_until()) {
        activeRentals = activeRentals.filter(r => r.route.type() !== traverse.route.type());
        activeRentals.push(traverse);
      }

      // 2. Check if this is our target traverse *before* we clean up ending rentals
      if (traverse.id === this.id) return activeRentals;

      // 3. Clean up rentals that have completed their journey at this traverse's target,
      // so they don't leak into *subsequent* legs past their end point.
      activeRentals = activeRentals.filter(rental => rental.rent_until() !== traverse.target_visit_id);
    }
    return [];
  });

  readonly inItinerary = computed((): boolean => {
    const plan = this.tripService.plan();
    if (!plan) return false;
    return plan.itinerary().some(v => v.nextTraverse()?.id === this.id);
  });

  readonly entryDate = computed((): Date | null => {
    if (!this.inItinerary()) return null;
    return this.source.exitDate();
  });

  readonly entryDateString = computed(() => {
    const date = this.entryDate();
    if (!date) return '';
    return formatDate(date);
  });

  readonly exitDate = computed((): Date | null => {
    if (!this.inItinerary()) return null;
    return this.target.entryDate();
  });

  readonly exitDateString = computed(() => {
    const date = this.exitDate();
    if (!date) return '';
    return formatDate(date);
  });

  readonly tourDays = computed((): number => {
    const start = this.entryDate();
    const end = this.rentUntilVisit()?.entryDate();
    if (!start || !end) return 1;
    return Math.max(daysBetween(start, end), 0) + 1;
  });

  readonly tourSummary = computed<TourSummary | null>(() => {
    if (!this.rent_until() || !this.inItinerary() || this.rentUntilDangling()) return null;

    const start = this.entryDate();
    const end = this.rentUntilVisit()?.entryDate();
    if (!start || !end) return null;

    const days = this.tourDays();
    const nights = Math.max(0, days - 1);
    const route = this.route;
    const tourRate = route.estimated_cost_tour() ?? 0;
    const estimatedDailyRate = route.estimated_cost_tour_basis() === 'total'
      ? tourRate / days
      : tourRate;
    const bookings = Array.from(this.tripService.trip()?.routeBookings().values() ?? [])
      .filter(booking => booking.route_id === this.route_id &&
        booking.final_price() != null && booking.departure_at() && booking.arrival_at())
      .map(booking => {
        const departureAt = parseUTCDateTime(booking.departure_at()!);
        const arrivalAt = parseUTCDateTime(booking.arrival_at()!);
        return {
          departureDate: parseUTCDate(booking.departure_at()!),
          arrivalDate: parseUTCDate(booking.arrival_at()!),
          dailyRate: (booking.final_price() ?? 0) / (daysBetween(departureAt, arrivalAt) + 1),
        };
      });

    let estimatedTotal = 0;
    let actualTotal = 0;
    let projectedTotal = 0;
    for (let i = 0; i < days; i++) {
      const tourDate = parseUTCDate(new Date(start.getTime() + i * DAY_MS).toISOString());
      const coveringBookings = bookings.filter(booking =>
        booking.departureDate <= tourDate && booking.arrivalDate >= tourDate
      );
      const actualDailyRate = coveringBookings.reduce((sum, booking) => sum + booking.dailyRate, 0);
      estimatedTotal += estimatedDailyRate;
      actualTotal += actualDailyRate;
      projectedTotal += coveringBookings.length ? actualDailyRate : estimatedDailyRate;
    }

    const includesAccommodation = this.includes_accommodation();
    const parts = (total: number): TourParts => {
      const accommodation = includesAccommodation && nights > 0
        ? total * TOUR_ACCOMMODATION_SHARE
        : 0;
      return { total, accommodation, other: total - accommodation };
    };

    return {
      days,
      nights,
      includesAccommodation,
      est: parts(estimatedTotal),
      act: parts(actualTotal),
      proj: parts(projectedTotal),
    };
  });

  readonly accommodationPerNight = computed(() => {
    const summary = this.tourSummary();
    if (!summary || summary.nights === 0) return { est: 0, act: 0, proj: 0 };
    return {
      est: summary.est.accommodation / summary.nights,
      act: summary.act.accommodation / summary.nights,
      proj: summary.proj.accommodation / summary.nights,
    };
  });

  readonly otherPerDay = computed(() => {
    const summary = this.tourSummary();
    if (!summary || summary.days === 0) return { est: 0, act: 0, proj: 0 };
    return {
      est: summary.est.other / summary.days,
      act: summary.act.other / summary.days,
      proj: summary.proj.other / summary.days,
    };
  });

  readonly cost_ = computed<CostComparison>(() => {
    if (!this.inItinerary()) return CostComparison.empty();

    const activeRentals = this.activeRentalSources();
    const r = this.route;
    const nights = (this.is_overnight() ? 1 : 0);
    const baseEst = r.estimated_cost() ?? 0;
    const allBookings = this.allOverlappingBookings();
    const directBookings = allBookings.filter(b => b.route_id === this.route_id);
    const actualPrice = directBookings.reduce((sum, b) => sum + (b.final_price() ?? 0), 0);
    const projPrice = directBookings.length > 0 ? actualPrice : (r.estimated_cost() ?? 0);

    let est = CostBreakdown.empty();
    let act = CostBreakdown.empty();
    let proj = CostBreakdown.empty();

    // ── 1. Accumulate costs from ALL active rentals ──
    for (const rentalSource of activeRentals) {
      const summary = rentalSource.tourSummary();
      if (summary) {
        const daysT = (rentalSource.id === this.id ? 1 : Math.max(0, this.source.nights())) + nights;
        const transportPerDay = rentalSource.otherPerDay();
        const accommodationPerNight = rentalSource.accommodationPerNight();

        est.transport += transportPerDay.est * daysT;
        act.transport += transportPerDay.act * daysT;
        proj.transport += transportPerDay.proj * daysT;

        est.accommodation += accommodationPerNight.est * nights;
        act.accommodation += accommodationPerNight.act * nights;
        proj.accommodation += accommodationPerNight.proj * nights;
        continue;
      }

      // Dangling rentals have no complete tour range; keep their legacy
      // per-leg calculation so their costs remain finite and stable.
      const tourRate = rentalSource.route.estimated_cost_tour() ?? 0;
      const dailyRate = rentalSource.route.estimated_cost_tour_basis() === 'total'
        ? tourRate / rentalSource.tourDays()
        : tourRate;
      const coveredVisitNights = (rentalSource.id === this.id) ? 1 : (this.source.nights() || 0);
      const total = dailyRate * (coveredVisitNights + nights);

      const rentalBookings = allBookings.filter(b => b.route_id === rentalSource.route_id);
      let actualTotal = 0;
      for (const b of rentalBookings) {
        if (b.departure_at() && b.arrival_at() && b.final_price() != null) {
          const numberOfDays = daysBetween(parseUTCDateTime(b.departure_at()!), parseUTCDateTime(b.arrival_at()!)) + 1;
          const actualDailyRate = b.final_price()! / numberOfDays;
          actualTotal += actualDailyRate * (coveredVisitNights + nights);
        }
      }
      const projTotal = rentalBookings.length > 0 ? actualTotal : total;

      if (rentalSource.includes_accommodation()) {
        est.transport += total * (1 - TOUR_ACCOMMODATION_SHARE);
        est.accommodation += total * TOUR_ACCOMMODATION_SHARE;
        act.transport += actualTotal * (1 - TOUR_ACCOMMODATION_SHARE);
        act.accommodation += actualTotal * TOUR_ACCOMMODATION_SHARE;
        proj.transport += projTotal * (1 - TOUR_ACCOMMODATION_SHARE);
        proj.accommodation += projTotal * TOUR_ACCOMMODATION_SHARE;
      } else {
        est.transport += total;
        act.transport += actualTotal;
        proj.transport += projTotal;
      }
    }

    // ── 2. Add current traverse route costs ONLY if not already covered by a matching tour/rental ──
    const hasMatchingRental = activeRentals.some(rental => rental.route.type() === r.type());
    if (!hasMatchingRental) {
      const distKey = (nights > 0) ? r.type() : 'default';
      const dist = ROUTE_DISTRIBUTIONS[distKey ?? 'default'] ?? ROUTE_DISTRIBUTIONS['default'];

      est.transport += baseEst * dist.transport;
      est.accommodation += baseEst * dist.accommodation;
      est.food += baseEst * dist.food;
      est.activities += baseEst * dist.activities;
      est.miscellaneous += baseEst * dist.miscellaneous;

      act.transport += actualPrice * dist.transport;
      act.accommodation += actualPrice * dist.accommodation;
      act.food += actualPrice * dist.food;
      act.activities += actualPrice * dist.activities;
      act.miscellaneous += actualPrice * dist.miscellaneous;

      proj.transport += projPrice * dist.transport;
      proj.accommodation += projPrice * dist.accommodation;
      proj.food += projPrice * dist.food;
      proj.activities += projPrice * dist.activities;
      proj.miscellaneous += projPrice * dist.miscellaneous;
    }

    return new CostComparison(est, act, proj);
  });

  // Bookings specifically relevant to this leg's active route type (for status, unbooked badges, paid/pending checks)
  readonly overlappingBookings = computed(() => {
    const entry = this.entryDate();
    const exit = this.exitDate();
    if (!entry || !exit) return [];

    const activeRentals = this.activeRentalSources();
    const matchingRental = activeRentals.find(r => r.route.type() === this.route.type());
    const targetRouteId = (matchingRental ?? this).route_id;

    return Array.from(this.tripService.trip()?.routeBookings().values() ?? [])
        .filter(b => {
          if (b.route_id !== targetRouteId || !b.departure_at() || !b.arrival_at()) return false;
          const dep_date = parseUTCDate(b.departure_at()!);
          const arr_date = parseUTCDate(b.arrival_at()!);
          return b.final_price() != null && dep_date <= exit && arr_date >= entry;
        });
  });

  // Bookings across ALL active rentals + this traverse's route (for comprehensive cost calculation)
  readonly allOverlappingBookings = computed(() => {
    const entry = this.entryDate();
    const exit = this.exitDate();
    if (!entry || !exit) return [];

    const activeRentals = this.activeRentalSources();
    // Gather all route IDs we need to account for (this traverse's route + all active rental routes)
    const relevantRouteIds = new Set([
      this.route_id,
      ...activeRentals.map(r => r.route_id)
    ]);

    return Array.from(this.tripService.trip()?.routeBookings().values() ?? [])
        .filter(b => {
          if (!relevantRouteIds.has(b.route_id) || !b.departure_at() || !b.arrival_at()) return false;
          const dep_date = parseUTCDate(b.departure_at()!);
          const arr_date = parseUTCDate(b.arrival_at()!);
          return dep_date <= exit && arr_date >= entry;
        });
  });

  readonly hasBookings = computed(() => this.overlappingBookings().length > 0);

  readonly allBookingsPaid = computed(() => {
    const bookings = this.overlappingBookings();
    return bookings.length > 0 && bookings.every(b => b.isPaid());
  });

  readonly bookingStatus = computed(() => {
    if (this.cost_().estimated.total === 0) return 'paid';
    if (!this.inItinerary()) return 'not-in-itinerary';
    if (!this.hasBookings()) return 'unbooked';
    return this.allBookingsPaid() ? 'paid' : 'pending';
  });

  constructor(
    data: ITraverse,
    private tripService: TripService
  ) {
    this.id = data.id || `${data.source_visit_id}-${data.target_visit_id}-${data.route_id}`;
    this.source_visit_id = data.source_visit_id.toString();
    this.target_visit_id = data.target_visit_id.toString();
    this.route_id = data.route_id.toString();
    this.plan_id = data.plan_id.toString();
    this.update(data);
  }

  get source(): Visit {
    const visit = this.tripService.plan()?.visits().get(this.source_visit_id);
    if (!visit) throw new Error(`Invariant Violation: Traverse ${this.id} references non-existent source Visit ${this.source_visit_id}`);
    return visit;
  }

  get target(): Visit {
    const visit = this.tripService.plan()?.visits().get(this.target_visit_id);
    if (!visit) throw new Error(`Invariant Violation: Traverse ${this.id} references non-existent target Visit ${this.target_visit_id}`);
    return visit;
  }

  get route(): Route {
    const route = this.tripService.trip()?.routes().get(this.route_id);
    if (!route) throw new Error(`Invariant Violation: Traverse ${this.id} references non-existent Route ${this.route_id}`);
    return route;
  }

  update(data: Partial<ITraverse>) {
    if ('priority' in data) this.priority.set(data.priority ?? 0);
    if ('is_overnight' in data) this.is_overnight.set(data.is_overnight ?? false);
    if ('rent_until' in data) this.rent_until.set(data.rent_until?.toString() ?? null);
    if ('includes_accommodation' in data) this.includes_accommodation.set(data.includes_accommodation ?? false);
    if ('cost' in data) this.cost.set(data.cost ?? null);
    if ('booked_days' in data) this.booked_days.set(data.booked_days ?? null);
  }

  toJSON(): ITraverse {
    return {
      source_visit_id: this.source_visit_id,
      target_visit_id: this.target_visit_id,
      route_id: this.route_id,
      plan_id: this.plan_id,
      priority: this.priority(),
      is_overnight: this.is_overnight(),
      rent_until: this.rent_until(),
      includes_accommodation: this.includes_accommodation(),
      cost: this.cost(),
      booked_days: this.booked_days()
    } as ITraverse;
  }
}
