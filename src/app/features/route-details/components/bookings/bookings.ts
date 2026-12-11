import { Component, inject, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TripService } from '../../../../services/trip';
import { LucideAngularModule } from 'lucide-angular';
import { Cost } from '../../../../components/ui2/cost/cost';
import { CostBreakdown, AggregateCostBreakdown } from '../../../../models/cost';
import { Route, UpdateRoute, TourCostBasis } from '../../../../models/route';
import { RouteBookings } from './route-bookings/route-bookings'
import { ROUTE_COLORS, ROUTE_ICONS } from '../../../../components/map-handler/config/map-styles.config';

@Component({
  selector: 'app-bookings',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, RouteBookings, Cost],
  templateUrl: './bookings.html',
  styleUrl: './bookings.css'
})
export class Bookings {
  public tripService = inject(TripService);
  route = input.required<Route>();

  updateRoute(route: Route, patch: UpdateRoute) {
    this.tripService.updateRoute(route.id, patch).subscribe();
  }

  actualCost = computed(() => {
    const traverses = this.route().traverses().filter(t => t.inItinerary());
    const sum = traverses.reduce(
      (total, t) => total.add(t.cost_().actual),
      CostBreakdown.empty()
    );
    return sum.transport > 0 ? Math.round(sum.transport / traverses.length) : null;
  });

  private tourSummaries = computed(() => this.route().tourStarts()
    .map(tour => tour.tourSummary())
    .filter((summary): summary is NonNullable<typeof summary> => summary !== null)
  );

  private tourTotals = computed(() => this.tourSummaries().reduce((totals, summary) => ({
    days: totals.days + summary.days,
    count: totals.count + 1,
    actual: totals.actual + summary.act.total,
    projected: totals.projected + summary.proj.total,
    accommodation: totals.accommodation + summary.proj.accommodation,
    transport: totals.transport + summary.proj.other,
  }), { days: 0, count: 0, actual: 0, projected: 0, accommodation: 0, transport: 0 }));

  tourActualCost = computed(() => {
    const totals = this.tourTotals();
    if (totals.count === 0 || totals.actual <= 0) return null;
    const denominator = this.route().estimated_cost_tour_basis() === 'total'
      ? totals.count
      : totals.days;
    return denominator > 0 ? totals.actual / denominator : null;
  });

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

  actualRatioMap = computed<Record<string, number | null>>(() => {
    const tour = this.tourTotals();
    return {
      regular: 1,
      tour: tour.projected > 0 ? tour.actual / tour.projected : null
    };
  });

  breakdownMap = computed<Record<string, AggregateCostBreakdown[]>>(() => {
    const tour = this.tourTotals();
    return {
      regular: [],
      tour: [
        { icon: 'hotel', iconColor: '#5dade2', label: 'Accommodation', value: tour.accommodation },
        { icon: 'car', iconColor: '#3887be', label: 'Transport', value: tour.transport },
      ].filter(row => row.value !== 0)
    };
  });

  setBasis(basis: TourCostBasis) {
    if (basis === this.route().estimated_cost_tour_basis()) return;
    this.updateRoute(this.route(), { estimated_cost_tour_basis: basis });
  }

  // ── Aggregates from traverses ────────────────────────────────
  // TODO

  // Total planned nights across all visits to this place
  // totalNights = computed(() =>
  //   this.place().visits().reduce((sum, v) => sum + v.nights(), 0) || 1
  // );
  //
  // // Sum of actual costs across all visits (each visit blends
  // // real expenses for elapsed nights + estimates for remaining)
  // visitsCostActual = computed(() =>
  //   this.place().visits().reduce(
  //     (total, v) => total.add(v.cost().actual),
  //     CostBreakdown.empty()
  //   )
  // );
  //
  // // ── Daily actual costs (per night average) ────────────────
  //
  // actualAccommodation = computed(() => {
  //   const total = this.visitsCostActual().accommodation;
  //   return total > 0 ? Math.round(total / this.totalNights()) : null;
  // });
  //
  // actualFood = computed(() => {
  //   const total = this.visitsCostActual().food;
  //   return total > 0 ? Math.round(total / this.totalNights()) : null;
  // });
  //
  // actualMiscellaneous = computed(() => {
  //   const total = this.visitsCostActual().miscellaneous;
  //   return total > 0 ? Math.round(total / this.totalNights()) : null;
  // });
  //
  // // ── One-time actual costs (totals) ────────────────────────
  //
  // actualActivities = computed(() => {
  //   const total = this.place().oneTimeCost().actual.activities;
  //   return total > 0 ? total : null;
  // });
  //
  // actualNotes = computed(() => {
  //   const total = this.place().oneTimeCost().actual.miscellaneous;
  //   return total > 0 ? total : null;
  // });
  //
  // getActualCost(id: string): number | null {
  //   switch (id) {
  //     case 'accommodation': return this.actualAccommodation();
  //     case 'food':          return this.actualFood();
  //     case 'miscellaneous': return this.actualMiscellaneous();
  //     case 'activities':    return this.actualActivities();
  //     case 'notes':         return this.actualNotes();
  //     default:              return null;
  //   }
  // }
}
