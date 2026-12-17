import { Component, inject, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TripService } from '../../../../services/trip';
import { LucideAngularModule } from 'lucide-angular';
import { Cost } from '../../../../components/ui2/cost/cost';
import { AggregateCostBreakdown, CATEGORY_META, CostBreakdown } from '../../../../models/cost';
import { Route, UpdateRoute, TourCostBasis } from '../../../../models/route';
import { RouteBookings } from './route-bookings/route-bookings'
import { ROUTE_ICONS } from '../../../../components/map-handler/config/map-styles.config';
import { CostColumnGroup } from '../../../../components/ui2/cost/cost-column-group';

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

@Component({
  selector: 'app-bookings',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, RouteBookings, Cost, CostColumnGroup],
  templateUrl: './bookings.html',
  styleUrl: './bookings.css'
})
export class Bookings {
  public tripService = inject(TripService);
  route = input.required<Route>();

  updateRoute(route: Route, patch: UpdateRoute) {
    console.log(patch);
    this.tripService.updateRoute(route.id, patch).subscribe();
  }

  // ── Regular legs ─────────────────────────────────────────────
  // Legs of this route that are in the itinerary and not covered by a tour
  // of the same route type. Amounts are full ticket prices (not the
  // transport/accommodation/food split used for totals).

  private regularSummaries = computed(() => this.route().traverses()
    .map(t => t.regularSummary())
    .filter((summary): summary is NonNullable<typeof summary> => summary !== null)
  );

  private regularTotals = computed(() => {
    const legs = this.regularSummaries();
    const booked = legs.filter(l => l.booked);
    const estimated = legs.filter(l => !l.booked);
    const sum = (items: typeof legs, pick: (l: (typeof legs)[number]) => number) =>
      items.reduce((total, l) => total + pick(l), 0);
    return {
      count: legs.length,
      days: sum(legs, l => l.days),
      nights: sum(legs, l => l.nights),
      bookedCount: booked.length,
      estimatedCount: estimated.length,
      actual: sum(legs, l => l.act),
      projected: sum(legs, l => l.proj),
      projectedBreakdown: legs.reduce((total, leg) => total.add(leg.projB), CostBreakdown.empty()),
      bookedValue: sum(booked, l => l.proj),
      estimatedValue: sum(estimated, l => l.proj),
    };
  });

  /** Average projected price per regular leg (booked legs at their real price, the rest at the estimate). */
  regularProjectedCost = computed(() => {
    const t = this.regularTotals();
    return t.count > 0 ? t.projected / t.count : null;
  });

  // ── Tours ────────────────────────────────────────────────────
  // Whole-tour amounts for tours that start on this route.

  private tourSummaries = computed(() => this.route().tourStarts()
    .map(tour => tour.tourSummary())
    .filter((summary): summary is NonNullable<typeof summary> => summary !== null)
  );

  private tourTotals = computed(() => this.tourSummaries().reduce((totals, summary) => ({
    days: totals.days + summary.days,
    nights: totals.nights + summary.nights,
    count: totals.count + 1,
    actual: totals.actual + summary.act.total,
    projected: totals.projected + summary.proj.total,
    accommodation: totals.accommodation + summary.proj.accommodation,
    breakdown: totals.breakdown.add(summary.proj),
  }), { days: 0, nights: 0, count: 0, actual: 0, projected: 0, accommodation: 0, breakdown: CostBreakdown.empty() }));

  /** Projected tour price per tour ('total' basis) or per tour day ('daily' basis). */
  tourProjectedCost = computed(() => {
    const totals = this.tourTotals();
    if (totals.count === 0) return null;
    const denominator = this.route().estimated_cost_tour_basis() === 'total'
      ? totals.count
      : totals.days;
    return denominator > 0 ? totals.projected / denominator : null;
  });

  hasTourAccommodation = computed(() => this.tourTotals().accommodation > 0);

  // ── Display ──────────────────────────────────────────────────

  routeIcon = computed(() => ROUTE_ICONS[this.route().type() as keyof typeof ROUTE_ICONS]);

  routeColor = computed(() => {
    return '#FFFFFF';
    // ROUTE_COLORS[this.route().type() as keyof typeof ROUTE_COLORS])
  });

  step = computed(() => {
    return {
      taxi: 10,
      flying: 50,
      driving: 20,
      bus: 10,
      train: 10,
      boat: 10,
      walking: 10,
      twowheeler: 5,
      other: 10,
    }[this.route().type() as string] ?? 10;
  });

  /** Share of the projection that is booked (solid underline). */
  actualRatioMap = computed<Record<string, number | null>>(() => {
    const regular = this.regularTotals();
    const tour = this.tourTotals();
    return {
      regular: regular.projected > 0 ? regular.actual / regular.projected : null,
      tour: tour.projected > 0 ? tour.actual / tour.projected : null
    };
  });

  /** Rows are totals across all legs/tours and sum to the projected total. */
  breakdownMap = computed<Record<string, AggregateCostBreakdown[]>>(() => {
    const regular = this.regularTotals();
    const tour = this.tourTotals();
    const tourSummaries = this.tourSummaries();

    const regularBudget = this.route().estimated_cost() ?? 0;
    const regularRows: AggregateCostBreakdown[] = [
      ...(regular.bookedCount > 0 ? [{
        label: `Booked (${plural(regular.bookedCount, 'leg')})`, value: regular.bookedValue,
        budget: regular.bookedCount * regularBudget,
        diff: regular.bookedCount * regularBudget - regular.bookedValue,
        ratio: 1,
      }] : []),
      ...(regular.estimatedCount > 0 ? [{
        label: `Estimated (${plural(regular.estimatedCount, 'leg')})`, value: regular.estimatedValue,
        budget: regular.estimatedValue, ratio: 0,
      }] : []),
    ];

    const tourNights = tour.nights === 0 ? tour.days : tour.nights;
    const tourRows = (['accommodation', 'food', 'activities', 'transport', 'miscellaneous'] as const).map(category => {
      const budget = tourSummaries.reduce((sum, summary) => sum + summary.est[category], 0);
      const value = tour.breakdown[category];
      const actual = tourSummaries.reduce((sum, summary) => sum + summary.act[category], 0);
      const nightsUnit = tour.nights === 0 ? 'day' : 'night';
      const unit = category === 'transport' ? 'day' : nightsUnit;
      const count = category === 'transport' ? tour.days : tourNights;
      const label = `${category === 'accommodation' ? 'Accommodation' : category === 'activities' ? 'Activities' : category === 'miscellaneous' ? 'Miscellaneous' : category[0].toUpperCase() + category.slice(1)} (${plural(count, unit)})`;
      const diff = budget - value;
      const ratio = value === 0 ? (actual === 0 ? 1 : 0) : actual / value;
      return { ...CATEGORY_META[category], label, value, budget, diff, ratio };
    }).filter(row => row.value !== 0 || row.budget !== 0);

    return { regular: regularRows, tour: tourRows };
  });

  setBasis(basis: TourCostBasis) {
    if (basis === this.route().estimated_cost_tour_basis()) return;
    this.updateRoute(this.route(), { estimated_cost_tour_basis: basis });
  }
}
