import { Country, ICountry } from './country';
import { Season } from './season';
import { TripService } from '../services/trip';
import { signal, computed } from '@angular/core';
import {LngLatLike} from 'mapbox-gl';
import {CATEGORY_META, CostBreakdown, CostComparison} from './cost';
import type {Activity} from './activity';
import type {PlaceNote} from './place-note';


export interface IPlace {
  id: string;
  name: string;
  lat: number;
  lng: number;
  country_id: string;
  season_id: string;
  trip_id: string;
  accommodation_cost?: number | null;
  food_cost?: number | null;
  miscellaneous_cost?: number | null;
  in_plans: string[];
}


export type NewPlace = Omit<IPlace, 'id' | 'season_id' | 'in_plans'>;
export type UpdatePlace = Partial<Pick<IPlace, 'name' | 'accommodation_cost' | 'food_cost' | 'miscellaneous_cost' | 'season_id'>>;


export class Place {
  id!: string;
  lat!: number;
  lng!: number;
  country_id!: string;
  season_id?: string | null;
  trip_id!: string;
  name = signal<string>('');
  readonly accommodation_cost = signal<number | null>(null);
  readonly food_cost = signal<number | null>(null);
  readonly miscellaneous_cost = signal<number | null>(null);
  readonly in_plans = signal<string[]>([]);

  readonly coordinates: LngLatLike = [this.lng, this.lat];
  readonly visits = computed(() =>
    this.tripService.plan()?.visitsArray().filter(v => v.place_id === this.id) ?? []
  );

  readonly activities = computed(() =>
    [...this.tripService.trip()?.activities().values() ?? []].filter(a => a.place_id === this.id) ?? []
  );

  readonly notes = computed(() =>
    [...this.tripService.trip()?.placeNotes().values() ?? []].filter(a => a.place_id === this.id) ?? []
  );

  readonly inItinerary = computed((): boolean => this.visits().some(v => v.inItinerary()));

  readonly oneTimeCost = computed<CostComparison>(() => {
    if (!this.inItinerary()) return CostComparison.empty();
    const activities = this.activities();
    const notes = this.notes();
    const budgetedActivities = activities.filter(a => a.status() !== 'excluded');
    const budgetedNotes = notes.filter(a => a.status() !== 'excluded');

    const est = new CostBreakdown(0, 0, 0,
      budgetedActivities.reduce((s, a) => s + (a.estimated_cost() ?? 0), 0),
      budgetedNotes.reduce((s, a) => s + (a.estimated_cost() ?? 0), 0));

    const act = new CostBreakdown(
      0, 0, 0,
      budgetedActivities.reduce((sum, activity) => sum + (activity.actual_cost() ?? 0), 0),
      budgetedNotes.reduce((sum, note) => sum + (note.actual_cost() ?? 0), 0)
    );
    let impEst = CostBreakdown.empty();

    const addStatusGroups = (items: (Activity | PlaceNote)[], category: 'activities' | 'miscellaneous') => {
      const groups = [
        { status: 'planned', kind: 'planned' as const, label: 'Still planned' },
        { status: 'planned', kind: 'done' as const, label: 'Done', done: true },
        { status: 'skipped', kind: 'skipped' as const, label: 'Skipped' },
        { status: 'excluded', kind: 'excluded' as const, label: 'Excluded' },
      ];

      for (const group of groups) {
        const matching = items.filter(item => group.done
          ? item.isDone()
          : item.status() === group.status && (group.status !== 'planned' || !item.isDone()));
        if (!matching.length) continue;

        const actualValue = matching.reduce((sum, item) => sum + item.projectedCost(), 0);
        const estimatedValue = matching.reduce((sum, item) => sum + (item.estimated_cost() ?? 0), 0);
        const skippedWithoutCost = group.status === 'skipped' && actualValue === 0;
        const displayOnly = group.status === 'excluded' || skippedWithoutCost;
        const value = skippedWithoutCost ? estimatedValue
          : group.status === 'excluded' ? estimatedValue
          : actualValue;
        impEst = impEst.add(CostBreakdown.fromContribution({
          category, kind: group.kind, group: group.status, label: group.label,
          quantity: matching.length, unit: 'item', ...CATEGORY_META[category], value,
          source: group.kind === 'done' || (group.status === 'skipped' && !skippedWithoutCost)
            ? 'actual' : 'estimated',
          counted: !displayOnly
        }));
      }
    };

    addStatusGroups(activities, 'activities');
    addStatusGroups(notes, 'miscellaneous');

    return new CostComparison(est, act, impEst);
  });

  readonly cost = computed<CostComparison>(() => {
    if (!this.inItinerary()) return CostComparison.empty();
    let total = this.oneTimeCost();
    this.visits().forEach(v => {
      total = total.add(v.cost());
    });
    return total;
  });

  readonly foodExpenses = computed(() =>
    Array.from(this.tripService.trip()?.expenses().values() ?? [])
      .filter(e => e.place_id === this.id && e.category() === 'food')
  );

  readonly miscExpenses = computed(() =>
    Array.from(this.tripService.trip()?.expenses().values() ?? [])
      .filter(e => e.place_id === this.id && e.category() === 'miscellaneous')
  );

  readonly nightsSpent = computed(() => {
    const today = new Date();
    return this.visits()
      .filter(v => v.entryDate() && new Date(v.entryDate()!) <= today)
      .reduce((sum, v) => sum + (v.nights() ?? 0), 0) || 1;
  });

  constructor(
    data: IPlace,
    private tripService: TripService
  ) {
    this.id = data.id.toString();
    this.country_id = data.country_id.toString();
    this.season_id = (data.season_id) ? data.season_id.toString() : null;
    this.trip_id = data.trip_id.toString();
    this.lng = data.lng;
    this.lat = data.lat;
    this.update(data);
  }

  get country(): Country {
    const country = this.tripService.trip()?.countries().get(this.country_id);
    if (!country) throw new Error(`Invariant Violation: Place ${this.id} references non-existent Country ${this.country_id}`);
    return country;
  }

  get season(): Season | undefined {
    return this.season_id ? this.tripService.trip()?.seasons().get(this.season_id) : undefined;
  }

  update(data: Partial<IPlace>) {
    if ('name' in data) this.name.set(data.name ?? '');
    if ('accommodation_cost' in data) this.accommodation_cost.set(data.accommodation_cost ?? null);
    if ('food_cost' in data) this.food_cost.set(data.food_cost ?? null);
    if ('miscellaneous_cost' in data) this.miscellaneous_cost.set(data.miscellaneous_cost ?? null);
    if ('in_plans' in data) this.in_plans.set(data.in_plans ?? []);
  }

  // get totalDailyCost(): number {
  //   return this.accommodation_cost() + this.food_cost() + this.miscellaneous_cost();
  // }

  getGoogleMapsLink(): string {
    return `https://www.google.com/maps?q=${this.lat},${this.lng}`;
  }

  toJSON(): IPlace {
    return {
      id: this.id,
      name: this.name(),
      lat: this.lat,
      lng: this.lng,
      country_id: this.country_id,
      season_id: this.season_id,
      trip_id: this.trip_id,
      accommodation_cost: this.accommodation_cost(),
      food_cost: this.food_cost(),
      miscellaneous_cost: this.miscellaneous_cost(),
    } as IPlace;
  }
}
