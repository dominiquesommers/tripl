import {Injectable, inject, computed} from '@angular/core';
import {TripService} from './trip';
import { CostComparison, costSummary } from '../models/cost';
import { Place } from '../models/place';
import { Country } from '../models/country';


@Injectable({ providedIn: 'root' })
export class CostService {
  tripService = inject(TripService);

//   public readonly totalChronological = computed<CostComparison>(() => { /* your existing body, unchanged */ });

  public readonly total = computed<CostComparison>(() => {
    const result = this.tripService.plan()?.cost() ?? CostComparison.empty();
    // const old = this.totalChronological();
    // if (Math.abs(old.improvedEstimate.total - result.improvedEstimate.total) > 0.005 ||
    //     Math.abs(old.estimated.total - result.estimated.total) > 0.005) {
    //     console.warn('Cost total mismatch', { chronological: old, plan: result });
    // }
    return result;
  });

  readonly summary = computed(() => costSummary(this.total()));
  readonly overview = computed(() => this.tripService.plan()?.overview() ?? []);
  readonly tripBreakdown = computed(() => this.tripService.plan()?.tripBreakdown() ?? []);

  public total_ = computed<CostComparison>(() => {
    const trip = this.tripService.trip();
    const plan = this.tripService.plan();
    if (!trip || !plan) return CostComparison.empty();
    const visits = plan.itinerary();
    const visitedPlaces = new Set<Place>();
    const visitedCountries = new Set<Country>();
    let current = CostComparison.empty();
    let total = CostComparison.empty();
    visits.forEach((visit) => {
    if (!visitedPlaces.has(visit.place)) {
        visitedPlaces.add(visit.place);
        current = current.add(visit.place.oneTimeCost());
    }
    if (!visitedCountries.has(visit.place.country)) {
        visitedCountries.add(visit.place.country);
        current = current.add(visit.place.country.oneTimeCost());
    }
    current = current.add(visit.cost());
    total = total.add(current);
    const traverse = visit.nextTraverse();
    if (traverse) {
        current = traverse.cost_();
    }
    });
    return total;
});
}