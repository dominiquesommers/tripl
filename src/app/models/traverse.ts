import {computed, signal} from '@angular/core';
import { Visit } from './visit';
import { Route } from './route';
import { TripService } from '../services/trip';
import {CostBreakdown, CostComparison, CostShares, estimateShares as estimateCostShares, sharesOf, splitContributions, 
  scaleBreakdownByCategories, pairContributions, tourContributions, tourRow,
  MODE_LABEL} from './cost';
import { parseUTCDate, parseUTCDateTime, daysBetween, formatDate } from '../utils/dates';


export interface ITraverse {
  id?: string;
  source_visit_id: string;
  target_visit_id: string;
  route_id: string;
  priority: number;
  is_overnight?: boolean;
  rent_until?: string | null
  includes_accommodation?: boolean | null;
  includes_food?: boolean | null;
  includes_activities?: boolean | null;
  plan_id: string;
  cost?: number | null;
  booked_days?: number | null;
}


export type NewTraverse = Omit<ITraverse, 'id'>;
export type UpdateTraverse = Partial<Pick<ITraverse, 'priority' | 'rent_until' | 'includes_accommodation' | 'includes_food' | 'includes_activities' | 'cost' | 'booked_days' | 'is_overnight'>>;

const DAY_MS = 86_400_000;

class TourParts extends CostBreakdown {
  get other(): number { return this.transport + this.food + this.activities + this.miscellaneous; }
}

interface TourSummary {
  days: number;
  nights: number;
  includesAccommodation: boolean;
  includesFood: boolean;
  includesActivities: boolean;
  est: TourParts;
  act: TourParts;
  proj: TourParts;
}

interface RegularSummary {
  est: number;      // full ticket price estimate for this leg
  act: number;      // sum of priced bookings for this leg (0 if none)
  proj: number;     // act if booked, otherwise est
  booked: boolean;
  estB: CostBreakdown;
  actB: CostBreakdown;
  projB: CostBreakdown;
  days: number;
  nights: number;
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
  includes_accommodation = signal<boolean | null>(null);
  includes_food = signal<boolean | null>(null);
  includes_activities = signal<boolean | null>(null);
  readonly includesAccommodation = computed(() => this.includes_accommodation() ?? false);
  readonly includesFood = computed(() => this.includes_food() ?? false);
  readonly includesActivities = computed(() => this.includes_activities() ?? false);
  cost = signal<number | null>(null);
  booked_days = signal<number | null>(null);

  readonly rentUntilVisit = computed((): Visit | null => {
    const rentUntil = this.rent_until();
    if (!rentUntil) return null;
    return this.tripService.plan()?.visits().get(rentUntil)!;
  });

  readonly startsTour = computed(() => !!this.rent_until() && !this.rentUntilDangling());

  readonly isTour = computed(() =>
    this.activeRentalSources().some(rs => rs.route.type() === this.route.type())
  );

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
      if (traverse.startsTour()) {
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

  readonly estimateShares = computed<CostShares>(() => {
    return estimateCostShares(this.route.type(), this.startsTour(), {
      overnight: this.is_overnight(),
      includesAccommodation: this.includesAccommodation(),
      includesFood: this.includesFood(),
      includesActivities: this.includesActivities()
    });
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
          ref: booking,
          departureDate: parseUTCDate(booking.departure_at()!),
          arrivalDate: parseUTCDate(booking.arrival_at()!),
          dailyRate: (booking.final_price() ?? 0) / (daysBetween(departureAt, arrivalAt) + 1),
        };
      });

    let estimated = CostBreakdown.empty();
    let actual = CostBreakdown.empty();
    let projected = CostBreakdown.empty();
    let includesAccommodation = false;
    let includesFood = false;
    let includesActivities = false;
    const estimateShares = this.estimateShares();
    for (let i = 0; i < days; i++) {
      const tourDate = parseUTCDate(new Date(start.getTime() + i * DAY_MS).toISOString());
      const coveringBookings = bookings.filter(booking =>
        booking.departureDate <= tourDate && booking.arrivalDate >= tourDate
      );
      const estimatedDay = splitContributions(estimatedDailyRate, estimateShares, 'tour', {
        kind: 'planned', source: 'estimated',
        group: category => `tour-${category}`,
        label: category => `Tour ${category}`,
      });
      const dayShares = coveringBookings.length
        ? coveringBookings.map(booking => sharesOf(booking.ref, estimateShares))
        : [estimateShares];
      includesAccommodation ||= dayShares.some(shares => shares.accommodation > 0);
      includesFood ||= dayShares.some(shares => shares.food > 0);
      includesActivities ||= dayShares.some(shares => shares.activities > 0);
      let actualDay = CostBreakdown.empty();
      for (const booking of coveringBookings) {
        actualDay = actualDay.add(splitContributions(booking.dailyRate, sharesOf(booking.ref, estimateShares), 'tour', {
          kind: 'tour', source: 'actual',
          group: category => `tour-${category}`,
          label: category => `Tour ${category}`,
        }));
      }
      estimated = estimated.add(estimatedDay);
      actual = actual.add(actualDay);
      projected = projected.add(coveringBookings.length ? actualDay : estimatedDay);
    }

    return {
      days,
      nights,
      includesAccommodation,
      includesFood,
      includesActivities,
      est: Object.assign(new TourParts(), estimated),
      act: Object.assign(new TourParts(), actual),
      proj: Object.assign(new TourParts(), projected),
    };
  });

  readonly perNight = computed(() => {
    const summary = this.tourSummary();
    if (!summary || summary.nights === 0) return { est: CostBreakdown.empty(), act: CostBreakdown.empty(), proj: CostBreakdown.empty() };
    const factors = { accommodation: 1 / summary.nights, food: 1 / summary.nights, activities: 1 / summary.nights, miscellaneous: 1 / summary.nights };
    return {
      est: scaleBreakdownByCategories(summary.est, factors),
      act: scaleBreakdownByCategories(summary.act, factors),
      proj: scaleBreakdownByCategories(summary.proj, factors),
    };
  });

  readonly transportPerDay = computed(() => {
    const summary = this.tourSummary();
    if (!summary || summary.days === 0) return { est: 0, act: 0, proj: 0 };
    return { est: summary.est.transport / summary.days, act: summary.act.transport / summary.days, proj: summary.proj.transport / summary.days };
  });

  readonly otherPerDay = computed(() => {
    const summary = this.tourSummary();
    if (!summary || summary.days === 0) return { est: CostBreakdown.empty(), act: CostBreakdown.empty(), proj: CostBreakdown.empty() };
    return {
      est: scaleBreakdownByCategories(summary.est, { transport: 1 / summary.days, food: 1 / summary.days, activities: 1 / summary.days }),
      act: scaleBreakdownByCategories(summary.act, { transport: 1 / summary.days, food: 1 / summary.days, activities: 1 / summary.days }),
      proj: scaleBreakdownByCategories(summary.proj, { transport: 1 / summary.days, food: 1 / summary.days, activities: 1 / summary.days }),
    };
  });

  readonly regularSummary = computed<RegularSummary | null>(() => {
    if (!this.inItinerary()) return null;
    // A tour of the same route type pays for this leg.
    if (this.activeRentalSources().some(r => r.route.type() === this.route.type())) return null;

    const est = this.route.estimated_cost() ?? 0;
    const priced = this.overlappingBookings();   // already priced-only and limited to this route when not covered
    const booked = priced.length > 0;
    const act = priced.reduce((sum, b) => sum + b.final_price()!, 0);
    const fallback = this.estimateShares();
    const estB = splitContributions(est, fallback, 'leg', {
      kind: 'planned', source: 'estimated', group: category => `leg-${category}`,
      label: category => `Estimated ${category}`,
    });
    const actB = priced.reduce((total, booking) => total.add(splitContributions(
      booking.final_price()!, sharesOf(booking, fallback), 'leg', {
        kind: 'booked', source: 'actual', group: category => `leg-${category}`,
        label: category => `Booked ${category}`,
      }
    )), CostBreakdown.empty());
    const entry = this.entryDate();
    const exit = this.exitDate();
    return {
      est, act, proj: booked ? act : est, booked, estB, actB, projB: booked ? actB : estB,
      days: entry && exit ? Math.max(1, daysBetween(parseUTCDate(entry.toISOString()), parseUTCDate(exit.toISOString())) + 1) : 1,
      nights: this.is_overnight() ? 1 : 0,
    };
  });

  readonly cost_ = computed<CostComparison>(() => {
    if (!this.inItinerary()) return CostComparison.empty();
    const nights = this.is_overnight() ? 1 : 0;
    let est = CostBreakdown.empty();    // numbers only
    let act = CostBreakdown.empty();    // numbers only
    let proj = CostBreakdown.empty();   // numbers + contributions (what the panels read)
    const numbers = (b: CostBreakdown) => new CostBreakdown(b.accommodation, b.transport, b.food, b.activities, b.miscellaneous);

    for (const rental of this.activeRentalSources()) {
      const summary = rental.tourSummary();
      if (!summary) continue;
      const daysT = (rental.id === this.id ? 1 : Math.max(0, this.source.nights())) + nights;
      const dayShare = daysT / summary.days;
      const nightShare = summary.nights > 0 ? nights / summary.nights : dayShare;   // 0-night tours stay on the legs

      for (const category of ['transport', 'accommodation', 'food', 'activities'] as const) {
        const transport = category === 'transport';
        const share = transport ? dayShare : nightShare;
        const budget = summary.est[category] * share;
        const actual = summary.act[category] * share;
        const projected = summary.proj[category] * share;
        est[category] += budget;
        act[category] += actual;
        if (!budget && !actual && !projected) continue;
        proj = proj.add(tourContributions({
          category, ...tourRow(category, rental.route.type()),
          quantity: transport ? daysT : nights, unit: transport ? 'day' : 'night',
          actual, projected, budget,
        }));
      }
    }

    const regular = this.regularSummary();
    if (regular) {
      const type = this.route.type() ?? 'other';
      est = est.add(numbers(regular.estB));
      act = act.add(numbers(regular.actB));
      proj = proj.add(pairContributions(numbers(regular.projB), numbers(regular.estB), category => ({
        kind: regular.booked ? 'booked' : 'planned',
        source: regular.booked ? 'actual' : 'estimated',
        ...(category === 'transport'
          ? { group: `mode:${type}`, label: MODE_LABEL[type] ?? 'Other', quantity: 1, unit: 'leg' as const }
          : { group: 'on-the-road', label: 'On the road', quantity: nights || undefined, unit: 'night' as const }),
      })));
    }
    return new CostComparison(est, act, proj);
  });

  readonly cost___ = computed<CostComparison>(() => {
    if (!this.inItinerary()) return CostComparison.empty();

    const activeRentals = this.activeRentalSources();
    const nights = (this.is_overnight() ? 1 : 0);
    const allBookings = this.allOverlappingBookings();

    let est = CostBreakdown.empty();
    let act = CostBreakdown.empty();
    let proj = CostBreakdown.empty();
    const addTo = (target: CostBreakdown, value: CostBreakdown) => {
      target.accommodation += value.accommodation;
      target.transport += value.transport;
      target.food += value.food;
      target.activities += value.activities;
      target.miscellaneous += value.miscellaneous;
      target.contributions.push(...value.contributions);
    };

    // ── 1. Accumulate costs from ALL active rentals ──
    for (const rentalSource of activeRentals) {
      const summary = rentalSource.tourSummary();
      if (summary) {
        const stayDaysT = rentalSource.id === this.id ? 0 : Math.max(0, this.source.nights());
        const daysT = (rentalSource.id === this.id ? 1 : stayDaysT) + nights;
        const perNight = rentalSource.perNight();
        const transportPerDay = rentalSource.transportPerDay();
        const addRental = (target: CostBreakdown, nightParts: CostBreakdown, transport: number) => {
          target.transport += transport * daysT;
          if (summary.nights > 0) {
            const factor = nights;
            target.accommodation += nightParts.accommodation * factor;
            target.food += nightParts.food * factor;
            target.activities += nightParts.activities * factor;
            target.miscellaneous += nightParts.miscellaneous * factor;
          }
        };
        addRental(est, perNight.est, transportPerDay.est);
        addRental(act, perNight.act, transportPerDay.act);
        addRental(proj, perNight.proj, transportPerDay.proj);
        if (summary.nights === 0) {
          for (const [target, parts] of [[est, summary.est], [act, summary.act], [proj, summary.proj]] as const) {
            const factor = daysT / summary.days;
            target.accommodation += parts.accommodation * factor; target.food += parts.food * factor;
            target.activities += parts.activities * factor; target.miscellaneous += parts.miscellaneous * factor;
          }
        }
        continue;
      }

      // Dangling rentals have no complete tour range; keep their legacy
      // per-leg calculation so their costs remain finite and stable.
      const tourRate = rentalSource.route.estimated_cost_tour() ?? 0;
      const dailyRate = rentalSource.route.estimated_cost_tour_basis() === 'total'
        ? tourRate / rentalSource.tourDays()
        : tourRate;
      const coveredVisitNights = (rentalSource.id === this.id) ? 1 : (this.source.nights() || 0);
      const rentalBookings = allBookings.filter(b => b.route_id === rentalSource.route_id && b.final_price() != null);
      const durationUnits = coveredVisitNights + nights;
      const fallbackShares = rentalSource.estimateShares();
      const estimatedParts = splitContributions(dailyRate * durationUnits, fallbackShares, 'tour', {
        kind: 'planned', source: 'estimated', group: category => `tour-${category}`,
        label: category => `Tour ${category}`,
      });
      let actualParts = CostBreakdown.empty();
      for (const b of rentalBookings) {
        if (b.departure_at() && b.arrival_at() && b.final_price() != null) {
          const numberOfDays = daysBetween(parseUTCDateTime(b.departure_at()!), parseUTCDateTime(b.arrival_at()!)) + 1;
          const actualDailyRate = b.final_price()! / numberOfDays;
          actualParts = actualParts.add(splitContributions(actualDailyRate * durationUnits, sharesOf(b, fallbackShares), 'tour', {
            kind: 'tour', source: 'actual', group: category => `tour-${category}`,
            label: category => `Tour ${category}`,
          }));
        }
      }
      addTo(est, estimatedParts);
      addTo(act, actualParts);
      addTo(proj, rentalBookings.length > 0 ? actualParts : estimatedParts);
    }

    // ── 2. Regular leg price, only if no matching tour pays for it ──
    const regular = this.regularSummary();
    if (regular) {
      addTo(est, regular.estB);
      addTo(act, regular.actB);
      addTo(proj, regular.projB);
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
    if (!this.inItinerary()) return 'not-in-itinerary';
    if (this.cost_().estimated.total === 0) return 'paid';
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
    if ('includes_accommodation' in data) this.includes_accommodation.set(data.includes_accommodation ?? null);
    if ('includes_food' in data) this.includes_food.set(data.includes_food ?? null);
    if ('includes_activities' in data) this.includes_activities.set(data.includes_activities ?? null);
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
      includes_food: this.includes_food(),
      includes_activities: this.includes_activities(),
      cost: this.cost(),
      booked_days: this.booked_days()
    } as ITraverse;
  }
}
