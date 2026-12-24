import {computed, Signal, signal, WritableSignal} from '@angular/core';
import { Place } from './place';
import { Traverse } from './traverse';
import {TripService} from '../services/trip';
import {Country} from './country';
import { computeRouteSpline, distSq, LngLat } from '../utils/geo';
import {CostBreakdown, CostComparison, assertCostComparisonBreakdowns} from './cost';
import {LngLatLike} from 'mapbox-gl';
import { LAND_MODES } from '../components/map-handler/config/map-styles.config';

export type RouteType = 'flying' | 'driving' | 'bus' | 'train' | 'boat' | 'walking' | 'twowheeler' | 'taxi' | 'other' | undefined;
export type TourCostBasis = 'daily' | 'total';

export interface IRoute {
  id: string;
  source: string;
  target: string;
  type: RouteType;
  distance: number;
  duration: number;
  estimated_cost?: number | null;
  estimated_cost_tour?: number | null;
  estimated_cost_tour_basis?: TourCostBasis;
  nights: number;
  route: string;
  actual_cost?: number | null;
  paid?: boolean;
  trip_id: string;
  in_plans: string[];

}


export type NewRoute = Omit<IRoute, 'id' | 'in_plans'>;
export type UpdateRoute = Partial<Pick<IRoute, 'type' | 'distance' | 'duration' | 'estimated_cost'
  | 'estimated_cost_tour' | 'estimated_cost_tour_basis' | 'nights' | 'route' | 'actual_cost' | 'paid'>>;


export class Route {
  id!: string;
  sourceId!: string;
  targetId!: string;
  trip_id!: string;
  type = signal<RouteType>(undefined);
  distance = signal<number>(0);
  duration = signal<number>(0);
  estimated_cost = signal<number | null>(null);
  estimated_cost_tour = signal<number | null>(null);
  estimated_cost_tour_basis = signal<TourCostBasis>('daily');
  nights = signal<number>(0);
  route = signal<string>('');
  actual_cost = signal<number | null>(null);
  paid = signal<boolean>(false);
  readonly in_plans = signal<string[]>([]);

  readonly name = computed(() => `${this.source.name()} → ${this.target.name()}`);

  readonly traverses = computed(() =>
    this.tripService.plan()?.traversesArray().filter(t => t.route_id === this.id) ?? []
  );

  readonly notes = computed(() =>
    [...this.tripService.trip()?.routeNotes().values() ?? []].filter(a => a.route_id === this.id) ?? []
  );

  readonly lineCoordinates = computed(() => {
    const source = this.source;
    const target = this.target;
    if (!source || !target) return [];
    return [
      [source.lng, source.lat],
      [target.lng, target.lat]
    ];
  });

  readonly path = computed((): LngLat[] => {
    const source = this.source;
    const target = this.target;
    if (!source || !target) return this.lineCoordinates() as LngLat[];

    let points: LngLat[];
    try {
      const parsed = JSON.parse(this.route());
      points = Array.isArray(parsed) && parsed.length >= 2 ? parsed : this.lineCoordinates();
    } catch {
      points = this.lineCoordinates() as LngLat[];
    }

    const first = points[0];
    const last = points[points.length - 1];
    const sourcePoint: [number, number] = [source.lng, source.lat];
    const targetPoint: [number, number] = [target.lng, target.lat];

    // Pragmatic fix: some rows were saved as [lat,lng] instead of [lng,lat].
    // Pick whichever orientation puts the endpoints closer to the known
    // source/target coords, and swap the whole path if it's the reversed one.
    const asIsError = distSq(first, sourcePoint) + distSq(last, targetPoint);
    const swappedError = distSq([first[1], first[0]], sourcePoint) + distSq([last[1], last[0]], targetPoint);

    if (swappedError < asIsError) {
      points = points.map(([a, b]): [number, number] => [b, a]);
    }

    // Re-evaluate first and last points after potential swap
    const normalizedFirst = points[0];
    const normalizedLast = points[points.length - 1];

    // Small threshold to check if it already starts/ends close to source/target
    // (prevents adding duplicate points if they are already practically identical)
    const threshold = 0.0001;

    if (distSq(normalizedFirst, sourcePoint) > threshold) {
      points.unshift(sourcePoint);
    }

    if (distSq(normalizedLast, targetPoint) > threshold) {
      points.push(targetPoint);
    }

    return points;
  });

  readonly routeSpline = computed((): LngLat[][] => {
    const source = this.source;
    const target = this.target;
    if (!source || !target) return [[]];
    return [computeRouteSpline(this.path(),
      [source.lng, source.lat], [target.lng, target.lat], this.source?.name() ?? '', this.type() ?? ''
    )];
  });

  readonly bookingStatuses = computed(() =>
    this.traverses()
      .filter(t => t.inItinerary())
      .map(t => t.bookingStatus())
  );

  readonly traversedAs = computed(() => {
    const traverses = this.traverses();
    if (traverses.some(t => t.isTour())) {
      return (traverses.some(t => t.inItinerary() && !t.activeRentalSources().length) ? 'both' : 'tour');
    };
    return this.inItinerary() ? 'segment' : null;
  });

  /** Traverses in the itinerary that start a tour on this route (priced from estimated_cost_tour). */
  readonly tourStarts = computed(() =>
    this.traverses().filter(t => t.inItinerary() && t.startsTour())
  );

  /** Traverses in the itinerary priced from estimated_cost, i.e. not covered by a rental of the same type. */
  readonly pricedAsSegment = computed(() =>
    this.traverses().filter(t =>
      t.inItinerary() && !t.activeRentalSources().some(rs => rs.route.type() === this.type())
    )
  );

  readonly regularCostMissing = computed(() =>
    this.estimated_cost() == null && this.pricedAsSegment().length > 0
  );

  readonly tourCostMissing = computed(() =>
    this.estimated_cost_tour() == null && this.tourStarts().length > 0
  );

  /** The tour of this route's type, started on another route, that covers one of this route's itinerary traverses. */
  readonly referencedTour = computed((): Traverse | null => {
    for (const t of this.traverses()) {
      if (!t.inItinerary()) continue;
      const start = t.activeRentalSources()
        .find(rs => rs.route.type() === this.type() && rs.route_id !== this.id);
      if (start) return start;
    }
    return null;
  });

  /** In-itinerary traverses not covered by a same-type tour that starts on another route. */
  readonly ownTraverses = computed(() =>
    this.traverses().filter(t =>
      t.inItinerary() &&
      !t.activeRentalSources().some(rs => rs.route.type() === this.type() && rs.route_id !== this.id)
    )
  );

  /** The route whose tour estimate this route's Tour row shows and edits. */
  readonly tourCostOwner = computed((): Route => {
    if (this.tourStarts().length > 0) return this;            // starting its own tour: own wins
    return this.referencedTour()?.route ?? this;              // member of a tour, else own default
  });

  readonly tourCostInherited = computed(() => this.tourCostOwner() !== this);

  /** Where a booking added from this panel belongs; null = both (own regular use and a tour member). */
  readonly bookingOwner = computed((): Route | null => {
    const tour = this.referencedTour();
    if (!tour || this.tourStarts().length > 0) return this;
    return this.pricedAsSegment().length > 0 ? null : tour.route;
  });

  readonly inItinerary = computed((): boolean => this.traverses().some(t => t.inItinerary()));

  readonly cost = computed<CostComparison>(() => {
    if (!this.inItinerary()) return CostComparison.empty();
    const estBase = CostBreakdown.empty();
    let total = new CostComparison(estBase, estBase.clone(), estBase.clone());
    this.traverses().forEach(t => {
      total = total.add(t.cost_());
    });
    assertCostComparisonBreakdowns(total)
    return total;
  });

  readonly isCrossCountry = computed(() => {
    return this.source.country_id !== this.target.country_id;
  });

  readonly middlePoint: Signal<[number, number]> = computed(() => {
    return [(this.source.lng + this.target.lng) / 2, (this.source.lat + this.target.lat) / 2];
  });

  popupCoords: LngLatLike | null = null;

  constructor(
    data: IRoute,
    private tripService: TripService
  ) {
    this.id = data.id.toString();
    this.sourceId = data.source.toString();
    this.targetId = data.target.toString();
    this.trip_id = data.trip_id.toString();
    this.update(data);
  }

  get source(): Place {
    const place = this.tripService.trip()?.places().get(this.sourceId);
    if (!place) throw new Error(`Invariant Violation: Route ${this.id} references non-existent source Place ${this.sourceId}`);
    return place;
  }

  get target(): Place {
    const place = this.tripService.trip()?.places().get(this.targetId);
    if (!place) throw new Error(`Invariant Violation: Route ${this.id} references non-existent target Place ${this.targetId}`);
    return place;
  }

  update(data: Partial<IRoute>) {
    if ('type' in data) this.type.set(data.type);
    if ('distance' in data) this.distance.set(data.distance ?? 0);
    if ('duration' in data) this.duration.set(data.duration ?? 0);
    if ('estimated_cost' in data) this.estimated_cost.set(data.estimated_cost ?? null);
    if ('estimated_cost_tour' in data) this.estimated_cost_tour.set(data.estimated_cost_tour ?? null);
    if ('estimated_cost_tour_basis' in data) this.estimated_cost_tour_basis.set(data.estimated_cost_tour_basis ?? 'daily');
    if ('nights' in data) this.nights.set(data.nights ?? 0);
    if ('route' in data) this.route.set(data.route ?? '');
    if ('actual_cost' in data) this.actual_cost.set(data.actual_cost ?? null);
    if ('paid' in data) this.paid.set(data.paid ?? false);
    if ('in_plans' in data) this.in_plans.set(data.in_plans ?? []);
  }

  toJSON(): IRoute {
    return {
      id: this.id,
      source: this.sourceId,
      target: this.targetId,
      type: this.type(),
      distance: this.distance(),
      duration: this.duration(),
      estimated_cost: this.estimated_cost(),
      estimated_cost_tour: this.estimated_cost_tour(),
      estimated_cost_tour_basis: this.estimated_cost_tour_basis(),
      nights: this.nights(),
      route: this.route(),
      actual_cost: this.actual_cost(),
      paid: this.paid()
    } as IRoute;
  }
}
