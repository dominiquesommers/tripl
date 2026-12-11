import {IPlace, Place} from './place';
import {computed, signal, untracked} from '@angular/core';
import {TripService} from '../services/trip';
import {Traverse} from './traverse';
import {CATEGORY_META, CostBreakdown, CostComparison} from './cost';
import { parseUTCDate, daysBetween, formatDate } from '../utils/dates';
import { todayUtc } from '../utils/today';


export interface IVisit {
  id: string;
  place_id: string;
  plan_id: string;
  nights: number;
  included: boolean;
}

export type NewVisit = Omit<IVisit, 'id'>;
export type UpdateVisit = Partial<Pick<IVisit, 'nights' | 'included'>>;

const DAY_MS = 86_400_000;

const STAY_LABELS: Record<string, string> = {
  excluded: 'Booked, room only',
  breakfast: 'Booked, breakfast included',
  'half-board': 'Booked, half board included',
  'full-board': 'Booked, full board included',
};

/** Status of a single night of a visit. */
export type NightStatus = 'paid' | 'not-in-itinerary' | 'layover' | 'free' | 'pending' | 'unbooked';

/** When several sources cover the same night, the one with the highest rank wins. */
const COVERAGE_RANK: Record<NightStatus, number> = { unbooked: 0, pending: 1, free: 2, layover: 2, "not-in-itinerary": 2, paid: 3 };

/** When summarising a visit, the most urgent (needs attention) night wins. */
const URGENCY_RANK: Record<NightStatus, number> = { free: 0, layover: 0, "not-in-itinerary": 0, paid: 1, pending: 2, unbooked: 3 };

export class Visit {
  id: string;
  place_id: string;
  plan_id: string;
  nights = signal<number>(0);
  included = signal<boolean>(true);

  readonly toString = computed(() => {
    return `${this.place?.name()} (${this.nights()}) (${this.id})`;
  })

  readonly outgoingTraverses = computed(() =>
    this.tripService.plan()?.traversesArray()
      .filter(t => t.source_visit_id === this.id)
      .sort((a, b) => a.priority() - b.priority())
      ?? []
  );

  readonly nextTraverse = computed((): Traverse | null => {
    const plan = this.tripService.plan();
    if (!plan) return null;
    const itinerary = plan.itinerary();
    const currentIndex = itinerary.findIndex(v => v.id === this.id);
    if (currentIndex === -1 || currentIndex >= itinerary.length - 1) return null;
    return this.outgoingTraverses().find(t => t.source === this && t.target === itinerary[currentIndex + 1]) ?? null;
  });

  readonly nextVisit = computed((): Visit | null => this.nextTraverse()?.target ?? null);

  readonly ingoingTraverses = computed(() =>
    this.tripService.plan()?.traversesArray().filter(t => t.target_visit_id === this.id) ?? []
  );

  readonly previousTraverse = computed((): Traverse | null => {
    const plan = this.tripService.plan();
    if (!plan) return null;
    const itinerary = plan.itinerary();
    const currentIndex = itinerary.findIndex(v => v.id === this.id);
    if (currentIndex <= 0) return null;
    return itinerary[currentIndex - 1].nextTraverse();
  });

  readonly previousVisit = computed((): Visit | null => this.previousTraverse()?.source ?? null);

  readonly entryDate = computed(() => {
    const plan = this.tripService.plan();
    if (!plan) return null;
    const startDate = parseUTCDate(plan.start_date()!);
    if (!startDate) return null;
    const itinerary = plan.itinerary();
    let totalNights = 0;
    for (const v of itinerary) {
      if (v.id === this.id) {
        const entry = new Date(startDate);
        entry.setUTCDate(entry.getUTCDate() + totalNights);
        return entry;
      }
      totalNights += v.nights();
      const traverse = v.nextTraverse();
      totalNights += (traverse?.is_overnight() ? 1 : 0)
    }
    return null;
  });

  readonly entryDateString = computed(() => {
    const date = this.entryDate();
    if (!date) return '';
    return formatDate(date);
  });

  readonly inItinerary = computed((): boolean => {
    return !!this.entryDate();
  });

  readonly exitDate = computed(() => {
    const start = this.entryDate();
    if (!start) return null;
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + this.nights());
    return end;
  });

  readonly exitDateString = computed(() => {
    const date = this.exitDate();
    if (!date) return '';
    return formatDate(date);
  });

  readonly totalDays = computed(() => {
    const start = this.entryDate();
    const end = this.exitDate();
    if (!start || !end) return 0;
    return daysBetween(start, end);
  });

  readonly monthDays = computed(() => {
    const start = this.entryDate();
    const end = this.exitDate();
    const results: Record<string, number> = {
      jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0,
      jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0
    };
    if (!start || !end) return results;
    const monthKeys = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    let current = new Date(start);
    const stopDate = new Date(end);
    while (current < stopDate) {
      const monthIndex = current.getUTCMonth();
      results[monthKeys[monthIndex]]++;
      current.setUTCDate(current.getUTCDate() + 1);
    }
    return results;
  });

  readonly calculateSeasonScore = computed(() => {
    const season = this.place.season;
    const daysMap = this.monthDays();
    if (!season) return 0;
    const monthKeys = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    return monthKeys.reduce((total, m) => {
      const days = daysMap[m];
      const score = (season as any)[m]();
      return total + (days * score);
    }, 0);
  });

  readonly activeRentalSources = computed<Traverse[]>(() => {
    const plan = this.tripService.plan();
    if (!plan) return [];
    const itinerary = plan.itinerary();
    let activeRentals: Traverse[] = [];

    for (const visit of itinerary) {
      // 1. Clear out rentals that end at this visit FIRST,
      // because arriving at C means the tour is no longer active at C.
      activeRentals = activeRentals.filter(rental => rental.rent_until() !== visit.id);

      // 2. Check if this is our target visit *before* cleaning up ending rentals
      if (visit.id === this.id) {
        return activeRentals;
      }

      // 3. Add any new rentals starting from this visit's outgoing traverse
      const traverse = visit.nextTraverse();
      if (traverse && traverse.rent_until()) {
        activeRentals = activeRentals.filter(r => r.route.type() !== traverse.route.type());
        activeRentals.push(traverse);
      }
    }
    return [];
  });

  readonly cost = computed<CostComparison>(() => {
    if (!this.inItinerary()) return CostComparison.empty();

    const n = this.nights() || 0;
    const p = this.place;
    const tourRentals = this.activeRentalSources().filter(r => r.includes_accommodation());
    const entry = this.entryDate();
    const exit  = this.exitDate();
    const shouldChargeAcc = tourRentals.length === 0;

    const est = new CostBreakdown(
      shouldChargeAcc ? n * (p.accommodation_cost() ?? 0) : 0,
      0, n * (p.food_cost() ?? 0), 0, n * (p.miscellaneous_cost() ?? 0));

    if (!entry || !exit || !this.tripService.trip()) {
      return new CostComparison(est, est.clone(), est.clone());
    }

    // ── Accommodation ──────────────────────────────────────────
    let accAct = CostBreakdown.empty();
    let accImpEst = CostBreakdown.empty();
    for (const rental of tourRentals) {
      const summary = rental.tourSummary();
      if (!summary) continue;

      const perNight = rental.accommodationPerNight();
      est.accommodation += perNight.est * n;

      const bookedValue = perNight.act * n;
      if (bookedValue !== 0) {
        const booked = CostBreakdown.fromContribution({
          category: 'accommodation', kind: 'tour', group: 'tour', label: 'Tour accommodation',
          quantity: n, unit: 'night', ...CATEGORY_META.accommodation,
          value: bookedValue, source: 'actual'
        });
        accAct = accAct.add(booked);
        accImpEst = accImpEst.add(booked);
      }

      const unbookedValue = (perNight.proj - perNight.act) * n;
      if (unbookedValue !== 0) {
        accImpEst = accImpEst.add(CostBreakdown.fromContribution({
          category: 'accommodation', kind: 'tour', group: 'tour', label: 'Tour accommodation',
          quantity: 0, unit: 'night', ...CATEGORY_META.accommodation,
          value: unbookedValue, source: 'estimated'
        }));
      }
    }

    if (shouldChargeAcc) {
      const bookings = this.overlappingBookings().map(booking => {
        const checkIn = parseUTCDate(booking.check_in()!);
        const checkOut = parseUTCDate(booking.check_out()!);
        return { booking, checkIn, checkOut, nights: daysBetween(checkIn, checkOut) };
      });
      let estimatedNights = 0;
      for (let i = 0; i < n; i++) {
        const night = new Date(entry.getTime() + i * DAY_MS);
        const coverage = bookings.find(({ checkIn, checkOut }) => night >= checkIn && night < checkOut);
        if (!coverage || coverage.nights <= 0) {
          estimatedNights++;
          continue;
        }
        const { booking, nights } = coverage;
        const amount = (booking.final_price() ?? 0) * (1 - booking.food_pct() / 100) / nights;
        const contribution = CostBreakdown.fromContribution({
          category: 'accommodation', kind: 'booked', group: `stay:${booking.foodInclusion()}`,
          label: STAY_LABELS[booking.foodInclusion()] ?? 'Booked', quantity: 1, unit: 'night',
          ...CATEGORY_META.accommodation, value: amount, source: 'actual'
        });
        accAct = accAct.add(contribution);
        accImpEst = accImpEst.add(contribution);
      }
      if (estimatedNights > 0) {
        accImpEst = accImpEst.add(CostBreakdown.fromContribution({
          category: 'accommodation', kind: 'remaining', group: 'remaining', label: 'Estimate',
          quantity: estimatedNights, unit: 'night', ...CATEGORY_META.accommodation,
          value: estimatedNights * (p.accommodation_cost() ?? 0), source: 'estimated'
        }));
      }
    }

    // ── Food ────────────────────────────────────────────────────
    let foodAct = CostBreakdown.empty();
    let foodImpEst = CostBreakdown.empty();
    const bookingNights = this.overlappingBookings().map(booking => {
      const checkIn = parseUTCDate(booking.check_in()!);
      const checkOut = parseUTCDate(booking.check_out()!);
      return { booking, checkIn, checkOut, nights: daysBetween(checkIn, checkOut) };
    });
    const remainingNightValues: number[] = [];
    const boardLabels: Record<string, string> = {
      breakfast: 'Breakfast', 'half-board': 'Half board', 'full-board': 'Full board'
    };
    for (let i = 0; i < n; i++) {
      const night = new Date(entry.getTime() + i * DAY_MS);
      const coverage = bookingNights.find(({ booking, checkIn, checkOut, nights }) =>
        booking.food_pct() > 0 && nights > 0 && night >= checkIn && night < checkOut
      );
      const boardValue = coverage
        ? (coverage.booking.final_price() ?? 0) * coverage.booking.food_pct() / 100 / coverage.nights
        : 0;
      if (coverage) {
        const inclusion = coverage.booking.foodInclusion();
        const contribution = CostBreakdown.fromContribution({
          category: 'food', kind: 'booked', group: `board:${inclusion}`,
          label: boardLabels[inclusion] ?? 'Board', quantity: 1, unit: 'night',
          ...CATEGORY_META.food, value: boardValue, source: 'actual'
        });
        foodAct = foodAct.add(contribution);
        foodImpEst = foodImpEst.add(contribution);
      }
      if (i >= this.nightsElapsed()) {
        remainingNightValues.push(Math.max(0, (p.food_cost() ?? 0) - boardValue));
      }
    }
    const foodExpenses = this.foodExpenses();
    const foodSpent = foodExpenses.reduce((sum, expense) => sum + expense.amount(), 0);
    if (foodExpenses.length > 0) {
      const contribution = CostBreakdown.fromContribution({
        category: 'food', kind: 'spent', group: 'expenses', label: 'Expenses',
        ...CATEGORY_META.food, value: foodSpent, source: 'actual'
      });
      foodAct = foodAct.add(contribution);
      foodImpEst = foodImpEst.add(contribution);
    }
    const foodRemaining = remainingNightValues.reduce((sum, value) => sum + value, 0);
    if (remainingNightValues.length > 0 && foodRemaining > 0) {
      foodImpEst = foodImpEst.add(CostBreakdown.fromContribution({
        category: 'food', kind: 'remaining', group: 'remaining', label: 'Remaining budget',
        quantity: remainingNightValues.length, unit: 'night', ...CATEGORY_META.food,
        value: foodRemaining, source: 'estimated'
      }));
    }

    // ── Miscellaneous ───────────────────────────────────────────
    let miscAct = CostBreakdown.empty();
    let miscImpEst = CostBreakdown.empty();
    const miscExpenses = this.miscExpenses();
    const miscSpent = miscExpenses.reduce((sum, expense) => sum + expense.amount(), 0);
    if (miscExpenses.length > 0) {
      const contribution = CostBreakdown.fromContribution({
        category: 'miscellaneous', kind: 'spent', group: 'expenses', label: 'Expenses',
        ...CATEGORY_META.miscellaneous, value: miscSpent, source: 'actual'
      });
      miscAct = miscAct.add(contribution);
      miscImpEst = miscImpEst.add(contribution);
    }
    const remaining = Math.max(0, n - this.nightsElapsed());
    const miscRemaining = remaining * (p.miscellaneous_cost() ?? 0);
    if (remaining > 0 && miscRemaining > 0) {
      miscImpEst = miscImpEst.add(CostBreakdown.fromContribution({
        category: 'miscellaneous', kind: 'remaining', group: 'remaining', label: 'Remaining budget',
        quantity: remaining, unit: 'night', ...CATEGORY_META.miscellaneous,
        value: miscRemaining, source: 'estimated'
      }));
    }

    return new CostComparison(est, accAct.add(foodAct).add(miscAct), accImpEst.add(foodImpEst).add(miscImpEst));
  });

  readonly foodExpenses = computed(() => {
    const entry = this.entryDate();
    const exit  = this.exitDate();
    if (!entry || !exit) return [];
    return Array.from(this.tripService.trip()?.expenses().values() ?? [])
      .filter(e => {
        if (e.place_id !== this.place_id || e.category() !== 'food') return false;
        const d = parseUTCDate(e.date());
        return d >= entry && d <= exit;
      });
  });

  readonly miscExpenses = computed(() => {
    const entry = this.entryDate();
    const exit  = this.exitDate();
    if (!entry || !exit) return [];
    return Array.from(this.tripService.trip()?.expenses().values() ?? [])
      .filter(e => {
        if (e.place_id !== this.place_id || e.category() !== 'miscellaneous') return false;
        const d = parseUTCDate(e.date());
        return d >= entry && d <= exit;
      });
  });

  readonly overlappingBookings = computed(() => {
    const entry = this.entryDate();
    const exit  = this.exitDate();
    if (!entry || !exit) return [];
    const placeBookings = Array.from(this.tripService.trip()?.placeBookings().values() ?? [])
      .filter(b => {
        if (b.place_id !== this.place_id || !b.check_in() || !b.check_out()) return false;
        const bIn  = new Date(b.check_in()!  + 'T00:00:00Z');
        const bOut = new Date(b.check_out()! + 'T00:00:00Z');
        return bIn < exit && bOut > entry;
      });
    return [...placeBookings];
  });

  readonly hasBookings = computed(() => this.overlappingBookings().length > 0);

  readonly allBookingsPaid = computed(() => {
    const bookings = this.overlappingBookings();
    return bookings.length > 0 && bookings.every(b => b.isPaid());
  });

  // ── Booking status ───────────────────────────────────────────────────────

  /**
   * One status per night of the visit, combining housing rentals and place bookings.
   * Empty for layovers (0 nights) and visits that are not in the itinerary.
   */
  readonly nightStatuses = computed<NightStatus[]>(() => {
    const entry = this.entryDate();
    const nights = this.nights();
    if (!entry || nights <= 0) return [];

    const result: NightStatus[] = Array(nights).fill('unbooked');
    const raise = (i: number, s: NightStatus) => {
      if (COVERAGE_RANK[s] > COVERAGE_RANK[result[i]]) result[i] = s;
    };

    // Housing rentals. Assumed to cover the whole visit (they carry no dates of their own here).
    for (const rental of this.activeRentalSources()) {
      if (!rental.includes_accommodation()) continue;
      const s = rental.bookingStatus() as NightStatus;
      for (let i = 0; i < nights; i++) raise(i, s);
    }

    // Place bookings, matched per night.
    const bookings = this.tripService.trip()?.placeBookings().values() ?? [];
    for (const b of bookings) {
      if (b.place_id !== this.place_id || !b.check_in() || !b.check_out()) continue;
      const bIn  = new Date(b.check_in()!  + 'T00:00:00Z').getTime();
      const bOut = new Date(b.check_out()! + 'T00:00:00Z').getTime();
      const s: NightStatus = b.isPaid() ? 'paid' : 'pending';
      for (let i = 0; i < nights; i++) {
        const night = entry.getTime() + i * DAY_MS;
        if (night >= bIn && night < bOut) raise(i, s);
      }
    }
    return result;
  });

  /**
   * Overall status for the small indicators (marker, timeline node): the most urgent night.
   * null means "show no indicator" (layover, not in itinerary, or excluded).
   */
  readonly bookingStatus = computed<NightStatus | null>(() => {
    if (!this.inItinerary()) return 'not-in-itinerary';
    if (this.nights() === 0) return 'layover';
    const s = this.nightStatuses();
    if (!s.length || !this.inItinerary() || !this.included()) return null;
    return s.reduce((worst, x) => (URGENCY_RANK[x] > URGENCY_RANK[worst] ? x : worst));
  });

  /** Nights covered by anything (paid, pending or free). For labels like "3/5 booked". */
  readonly bookedNights = computed(
    () => this.nightStatuses().filter(s => s !== 'unbooked').length
  );

  /** Runs of consecutive nights with the same status, for a segmented bar where there is room. */
  readonly indicatorSegments = computed(() => {
    if (!this.inItinerary() || !this.included()) return [];
    const runs: { status: NightStatus; nights: number }[] = [];
    for (const status of this.nightStatuses()) {
      const last = runs.at(-1);
      if (last?.status === status) last.nights++;
      else runs.push({ status, nights: 1 });
    }
    return runs;
  });


  readonly nightsElapsed = computed(() => {
    const entry = this.entryDate();
    const exit  = this.exitDate();
    if (!entry || !exit) return 0;
    const today = todayUtc();
    if (today <= entry) return 0;             // visit hasn't started
    if (today >= exit)  return this.nights(); // visit fully passed
    return daysBetween(entry, today);         // partially elapsed
  });

  constructor(
    data: IVisit,
    private tripService: TripService
  ) {
    this.id = data.id.toString();
    this.place_id = data.place_id.toString();
    this.plan_id = data.plan_id.toString();
    this.update(data);
  }

  get place(): Place {
    const place = this.tripService.trip()?.places().get(this.place_id);
    if (!place) throw new Error(`Invariant Violation: Visit ${this.id} references non-existent Place ${this.place_id}`);
    return place;
  }

  update(data: Partial<IVisit>) {
    if ('nights' in data) this.nights.set(data.nights ?? 0);
    if ('included' in data) this.included.set(data.included ?? true);
  }

  toJSON(): IVisit {
    return {
      id: this.id,
      place_id: this.place_id,
      plan_id: this.plan_id,
      nights: this.nights(),
      included: this.included()
    } as IVisit;
  }
}
