import { Component, inject, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TripService } from '../../../../services/trip';
import { LucideAngularModule } from 'lucide-angular';
import { Place } from '../../../../models/place';
import { Cost } from '../../../../components/ui2/cost/cost';
import { CostBreakdown, AggregateCostBreakdown } from '../../../../models/cost';
import { Expenses } from './expenses/expenses'
import { PlaceBookings } from './place-bookings/place-bookings'

@Component({
  selector: 'app-bookings',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, Cost, Expenses, PlaceBookings],
  templateUrl: './bookings.html',
  styleUrl: './bookings.css'
})
export class Bookings {
  public tripService = inject(TripService);
  place = input.required<Place>();

  // ── Category config ───────────────────────────────────────

  dailyCategories = [
    { id: 'accommodation', label: 'Accommodation', icon: 'hotel',        step: 10 },
    { id: 'food',          label: 'Food & Drink',  icon: 'utensils',     step: 5  },
    { id: 'miscellaneous', label: 'Miscellaneous', icon: 'shopping-bag', step: 5  },
  ];

  oneTimeCategories = [
    { id: 'activities', label: 'Activities', icon: 'heart',      step: 10 },
    { id: 'notes',      label: 'Notes',      icon: 'notebook-pen', step: 10 },
  ];

  getCategoryColor(id: string): string {
    switch (id) {
      case 'accommodation': return '#5dade2';
      case 'food':          return '#58d68d';
      case 'miscellaneous': return '#f39c12';
      case 'activities':    return '#a78bfa';
      case 'notes':         return '#f87171';
      default:              return '#8e8e93';
    }
  }

  getCategoryIcon(id: string): string {
    switch (id) {
      case 'accommodation': return 'hotel';
      case 'food':          return 'utensils';
      case 'miscellaneous': return 'shopping-bag';
      case 'activities':    return 'heart';
      case 'notes':         return 'notebook-pen';
      default:              return 'help-circle';
    }
  }

  // ── Estimated costs (editable for daily, read-only for one-time) ──────
  estimatedCostMap = computed<Record<string, number>>(() => {
    const p = this.place();
    return {
      accommodation: p.accommodation_cost() ?? 0,
      food: p.food_cost() ?? 0,
      miscellaneous: p.miscellaneous_cost() ?? 0,
      activities: p.oneTimeCost().estimated.activities,
      notes: p.oneTimeCost().estimated.miscellaneous
    }
  });

  updateEstimatedCost(id: string, newValue: number | null) {
    if (newValue === null) newValue = 0;
    if (['accommodation', 'food', 'miscellaneous'].includes(id)) {
      this.tripService.updatePlace(this.place().id, {
        [`${id}_cost`]: newValue
      }).subscribe();
    }
    // one-time costs are aggregated from activities/notes — not directly editable here
  }

  // ── Aggregates from visits ────────────────────────────────

  // Total planned nights across all visits to this place
  totalNights = computed(() =>
    this.place().visits().filter(v => v.inItinerary()).reduce((sum, v) => sum + v.nights(), 0) || 1
  );

  dailyBreakdownTotalLabel = computed(() => {
    const nights = this.totalNights();
    return `Total (${nights} ${nights === 1 ? 'night' : 'nights'})`;
  });

  // Sum of actual costs across all visits (each visit blends
  // real expenses for elapsed nights + estimates for remaining)
  visitsCostActual = computed(() =>
    this.place().visits().reduce(
      (total, v) => total.add(v.inItinerary() ? v.cost().actual : CostBreakdown.empty()),
      CostBreakdown.empty()
    )
  );

  // ── Daily actual costs (per night average) ────────────────

  actualAccommodation = computed(() => {
    const total = this.visitsCostActual().accommodation;
    return total > 0 ? Math.round(total / this.totalNights()) : null;
  });

  actualFood = computed(() => {
    const total = this.visitsCostActual().food;
    return total > 0 ? Math.round(total / this.totalNights()) : null;
  });

  actualMiscellaneous = computed(() => {
    const total = this.visitsCostActual().miscellaneous;
    return total > 0 ? Math.round(total / this.totalNights()) : null;
  });

  // ── One-time actual costs (totals) ────────────────────────

  actualActivities = computed(() => {
    const total = this.place().oneTimeCost().actual.activities;
    return total > 0 ? total : null;
  });

  actualNotes = computed(() => {
    const total = this.place().oneTimeCost().actual.miscellaneous;
    return total > 0 ? total : null;
  });

  actualCostMap = computed<Record<string, number | null>>(() => ({
    accommodation: this.actualAccommodation(),
    food: this.actualFood(),
    miscellaneous: this.actualMiscellaneous(),
    activities: this.actualActivities(),
    notes: this.actualNotes()
  }));

  visitsCostImpEst = computed(() =>
    this.place().visits().reduce(
      (total, v) => total.add(v.inItinerary() ? v.cost().improvedEstimate : CostBreakdown.empty()),
      CostBreakdown.empty()
    )
  );

  breakdownMap = computed<Record<string, AggregateCostBreakdown[]>>(() => {
    const daily = this.visitsCostImpEst();
    const oneTime = this.place().oneTimeCost().improvedEstimate;
    return {
      accommodation: daily.breakdown('accommodation'),
      food: daily.breakdown('food'),
      miscellaneous: daily.breakdown('miscellaneous'),
      activities: oneTime.breakdown('activities'),
      notes: oneTime.breakdown('miscellaneous'),
    };
  });

  actualRatioMap = computed<Record<string, number | null>>(() => {
    const daily = this.visitsCostImpEst();
    const oneTime = this.place().oneTimeCost().improvedEstimate;
    return {
      accommodation: daily.ratio('accommodation'),
      food: daily.ratio('food'),
      miscellaneous: daily.ratio('miscellaneous'),
      activities: oneTime.ratio('activities'),
      notes: oneTime.ratio('miscellaneous'),
    };
  });
}
