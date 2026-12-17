import { computed, signal } from '@angular/core';
import { Visit } from './visit';
import {ITraverse, Traverse} from './traverse';
import {Place} from './place';
import {IVisit} from './visit';
import type { Country } from './country';
import {CostComparison, dumpCostTree, AggregateCostBreakdown, categoryRows, costSummary, assertCostComparisonBreakdowns} from './cost';
import {TripService} from '../services/trip';
import {COUNTRY_FLAGS} from '../components/map-handler/config/countries.config';
import {Season} from './season';

export interface PlanDataPackage {
  readonly plan: IPlan;
  readonly visits: IVisit[];
  readonly traverses: ITraverse[];
}

export interface IPlan {
  id: string;
  name: string;
  start_date: string;
  note: string;
  priority: number;
  lat: number;
  lng: number;
  zoom: number;
  trip_id: string;
  source_visit_id: string | null;
}

export type NewPlan = Omit<IPlan, 'id'>;
export type UpdatePlan = Partial<Pick<IPlan, 'name' | 'start_date' | 'note' | 'priority' | 'source_visit_id'>>;
export type PersistentUpdatePlan = Partial<Pick<IPlan, 'lat' | 'lng' | 'zoom'>>;

export class Plan {
  id!: string;
  trip_id!: string;
  lng!: number;
  lat!: number;
  zoom!: number;
  source_visit_id = signal<string | null>(null);
  name = signal<string>('');
  start_date = signal<string | null>(null);
  note = signal<string>('');
  priority = signal<number>(0);

  readonly visits = signal<Map<string, Visit>>(new Map());
  readonly visitsArray = computed(() => Array.from(this.visits().values()));
  readonly sourceVisit = computed(() => this.visits()?.get(this.source_visit_id() ?? '') ?? null);

  readonly traverses = signal<Map<string, Traverse>>(new Map());
  readonly traversesArray = computed(() => Array.from(this.traverses().values()));

  readonly startDateString = computed(() => {
    if (!this.start_date()) return '';
    return new Date(this.start_date()!.split(/[T ]/)[0] + 'T00:00:00Z').toLocaleDateString('nl-NL', { weekday: 'short', timeZone: 'UTC' });
  });

  readonly itinerary = computed(() => {
    const source = this.sourceVisit();
    if (!source) return [];
    const sequence: Visit[] = [];
    const seen = new Set<string>();
    let currentVisit: Visit | null = source;
    while (currentVisit && !seen.has(currentVisit.id)) {
      seen.add(currentVisit.id);
      sequence.push(currentVisit);
      currentVisit = currentVisit.outgoingTraverses().filter(t => t.target?.included() && !seen.has(t.target?.id))[0]?.target ?? null;
    }
    return sequence;
  });

  readonly itineraryTraverses = computed(() => {
    const itinerary = this.itinerary() ?? [];
    return itinerary
      .map(v => v.nextTraverse())
      .filter((t): t is Traverse => !!t);
  });

  readonly visitedCountries = computed<Country[]>(() => {
    const seen = new Set<Country>();
    const result: Country[] = [];
    for (const visit of this.itinerary()) {
      const country = visit.place.country;
      if (seen.has(country) || !country.inItinerary()) continue;
      seen.add(country);
      result.push(country);
    }
    return result;
  });

  readonly countryCosts = computed(() =>
    this.visitedCountries().map(country => ({ country, cost: country.cost() })));

  readonly betweenCost = computed(() =>
    [...(this.tripService.trip()?.routes().values() ?? [])]
      .filter(r => r.isCrossCountry())
      .reduce((t, r) => t.add(r.cost()), CostComparison.empty()));

  readonly cost = computed<CostComparison>(() => {
    const total = this.countryCosts().reduce((t, e) => t.add(e.cost), CostComparison.empty()).add(this.betweenCost());
    assertCostComparisonBreakdowns(total);
    return total;
  });

  private readonly hasBetween = computed(() => {
    const b = this.betweenCost();
    return b.improvedEstimate.total !== 0 || b.estimated.total !== 0;
  });

  /** Countries in itinerary order plus Between countries, so the list adds up to cost(). */
  readonly overview = computed(() => {
    const entries = this.countryCosts().map(e => ({
      id: e.country.id, name: e.country.name, ...costSummary(e.cost), breakdown: categoryRows(e.cost),
    }));
    if (this.hasBetween()) {
      const between = this.betweenCost();
      entries.push({ id: 'between', name: 'Between countries', ...costSummary(between), breakdown: categoryRows(between) });
    }
    return entries;
  });

  /** Trip popup rows: category totals over the countries, plus one Between countries row. */
  readonly tripBreakdown = computed<AggregateCostBreakdown[]>(() => {
    const countries = this.countryCosts().reduce((t, e) => t.add(e.cost), CostComparison.empty());
    const rows = categoryRows(countries);
    if (this.hasBetween()) {
      rows.push({ ...this.betweenCost().improvedEstimate.sectionTotal(), label: 'Between countries', icon: 'route', iconColor: '#8e8e93' });
    }
    return rows;
  });

  readonly danglingTours = computed(() => this.traversesArray().filter(t => t.rentUntilDangling()));

  readonly cost___ = computed<CostComparison>(() => {
    let total = CostComparison.empty();
    const trip = this.tripService.trip();
    if (!trip) return total;
    Array.from(trip.countries().values()).forEach(c => {
      total = total.add(c.cost());
    });
    console.log(dumpCostTree(Array.from(trip.countries().values())));
    Array.from(trip.routes().values()).filter(r => r.isCrossCountry()).forEach(r => {
      total = total.add(r.cost());
    });
    return total;
  });

  readonly itinerarySeasons = computed(() => {
    const sequence = this.itinerary();
    const uniqueSeasons: Season[] = [];

    sequence.forEach((visit) => {
      const season = visit.place.season;
      if (!season || visit.totalDays() <= 0) return;
      const lastSeason = uniqueSeasons[uniqueSeasons.length - 1];
      if (lastSeason?.id !== season.id) {
        uniqueSeasons.push(season);
      }
    });

    return uniqueSeasons;
  });

  constructor(
    data: IPlan,
    visits: Visit[],
    traverses: Traverse[],
    private tripService: TripService
  ) {
    this.id = data.id.toString();
    this.trip_id = data.trip_id.toString();
    this.lat = data.lat;
    this.lng = data.lng;
    this.zoom = data.zoom;
    this.update(data);
    this.visits.set(new Map(visits.map(v => [v.id, v])));
    this.traverses.set(new Map(traverses.map(t => [t.id, t])));
  }

  update(data: Partial<IPlan>) {
    if ('name' in data) this.name.set(data.name ?? '');
    if ('start_date' in data) this.start_date.set(data.start_date ?? null);
    if ('note' in data) this.note.set(data.note ?? '');
    if ('priority' in data) this.priority.set(data.priority ?? 0);
    if ('source_visit_id' in data) this.source_visit_id.set(data.source_visit_id?.toString() ?? null);
  }

  addVisit(visit: Visit) {
    this.visits.update(vs => { const newMap = new Map(vs); newMap.set(visit.id, visit); return newMap; });
  }

  removeVisit(visit: Visit): { traverseIds: string[] } {
    const traverseIds: string[] = [];
    // 1. Remove the Visit itself
    this.visits.update(vs => { const newMap = new Map(vs); newMap.delete(visit.id); return newMap; });
    // 2. Cascade to Traverses
    // Any traverse using this visit as a source or target is now an orphan
    this.traverses.update(ts => {
      const newMap = new Map(ts);
      for (const [id, traverse] of ts) {
        if (traverse.source_visit_id === visit.id || traverse.target_visit_id === visit.id) {
          traverseIds.push(id);
          newMap.delete(id);
        }
      }
      return newMap;
    });

    return { traverseIds };
  }

  addTraverse(traverse: Traverse) {
    this.traverses.update(ts => { const newMap = new Map(ts); newMap.set(traverse.id, traverse); return newMap; });
  }

  removeTraverse(traverse: Traverse) {
    this.traverses.update(ts => { const newMap = new Map(ts); newMap.delete(traverse.id); return newMap; });
  }

  removeVisitsByPlace(place: Place): string[] {
    const visitsToRemove = this.visitsArray().filter(v => v.place_id === place.id);
    visitsToRemove.forEach(visit => this.removeVisit(visit));
    return visitsToRemove.map(v => v.id);
  }

  // get totalPlanCost(): number {
  //   // We sum up the costs of the places referenced in each visit
  //   return this.visitsArray().reduce((sum, visit) => sum + (visit.place?.totalDailyCost ?? 0), 0);
  // }

  toJSON(): IPlan {
    return {
      id: this.id,
      trip_id: this.trip_id,
      name: this.name(),
      start_date: this.start_date()?.split(/[T ]/)[0],
      note: this.note(),
      priority: this.priority(),
      source_visit_id: this.source_visit_id(),
      lat: this.lat,
      lng: this.lng,
      zoom: this.zoom
    } as IPlan;
  }
}
