import {Injectable, inject, signal, effect, computed, untracked, Signal} from '@angular/core';
import {
  Observable, tap, forkJoin, switchMap, catchError, throwError, shareReplay, concat, from,
  finalize, EMPTY, of, combineLatest, Subject, defaultIfEmpty, filter, take, timeout, defer
} from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiService } from './api';
import {IUserPlan, IUserTrip, TripMember, TripsDataPackage, UpdateUserTrip, UserPlan, UserTrip} from '../models/user';
import {ITrip, Trip, TripDataPackage, UpdateTrip} from '../models/trip';
import {IPlan, PersistentUpdatePlan, Plan, PlanDataPackage, UpdatePlan} from '../models/plan';
import {Country, ICountry, UpdateCountry} from '../models/country';
import {ISeason, Season} from '../models/season';
import {Place, NewPlace, UpdatePlace, IPlace} from '../models/place';
import {IVisit, NewVisit, UpdateVisit, Visit} from '../models/visit';
import { AuthService } from './auth';
import {ITraverse, NewTraverse, Traverse, UpdateTraverse} from '../models/traverse';
import {IRoute, NewRoute, Route, RouteType, TourCostBasis, UpdateRoute} from '../models/route';
import {ROUTE_ICONS, LAND_MODES} from '../components/map-handler/config/map-styles.config';
import {environment} from '../../environments/environment';
import {MockService} from './mock';
import {RoutingService} from './routing';
import {toObservable, toSignal} from '@angular/core/rxjs-interop';
import {NotificationService} from './notification';
import {Router} from '@angular/router';
import {CountryNote, ICountryNote, NewCountryNote, UpdateCountryNote} from '../models/country-note';
import {Activity, IActivity, NewActivity, UpdateActivity} from '../models/activity';
import {IPlaceNote, NewPlaceNote, PlaceNote, UpdatePlaceNote} from '../models/place-note';
import {IRouteNote, NewRouteNote, RouteNote, UpdateRouteNote} from '../models/route-note';
import {Expense, IExpense, NewExpense, UpdateExpense} from '../models/expense';
import {IPlaceBooking, NewPlaceBooking, PlaceBooking, UpdatePlaceBooking} from '../models/place-booking';
import {IRouteBooking, NewRouteBooking, RouteBooking, UpdateRouteBooking} from '../models/route-booking';
import { NavigationService } from './navigation';
import { hasChanges } from '../utils/changes';
import { logLoadTiming, startLoadTimer } from '../utils/load-timing';
import { TripCacheService, splitPackage } from './trip-cache';


export type ExpenseOwnerType =
  | 'activity'
  | 'place_note'
  | 'country_note'
  | 'trip_note'
  | 'place_booking'
  | 'route_booking'
  | 'place';

type CostFields = {
  estimated_cost?: number | null;
  actual_cost?: number | null;
};

@Injectable({ providedIn: 'root' })
export class TripService {
  router = inject(Router);
  apiService = inject(ApiService);
  authService = inject(AuthService);
  navigationService = inject(NavigationService);
  mockService = inject(MockService);
  routingService = inject(RoutingService);
  notifierService = inject(NotificationService);
  cache = inject(TripCacheService);
  private readonly roleConfirmed$ = toObservable(this.authService.roleConfirmed);
  private shownTripPackages = new Map<string, TripDataPackage>();
  private shownTrips = new Map<string, Trip>();
  private shownPlanPackages = new Map<string, PlanDataPackage>();
  private shownPlans = new Map<string, Plan>();
  private readonly planPackageSources = new WeakMap<object, 'cache' | 'backend'>();

  private readonly resetInteractionSubject = new Subject<void>();
  readonly resetInteraction$ = this.resetInteractionSubject.asObservable();

  private triggerReset() {
    this.resetInteractionSubject.next();
  }

  private readonly refreshTripsTrigger = signal<number>(0);
  readonly tripsLoaded = signal(false);
  readonly dataSource = signal<'none' | 'cache' | 'network'>('none');
  readonly synced = signal(false);
  readonly offline = signal(false);
  readonly trips = toSignal(
    combineLatest([
      toObservable(this.authService.user),
      toObservable(this.authService.authReady),
      toObservable(this.navigationService.tripId),
      toObservable(this.refreshTripsTrigger)
    ]).pipe(
      switchMap(([user, ready, tripId, _refreshCount]) => {
        if (!ready) return of([]);
        if (!user?.uid && !tripId) { this.tripsLoaded.set(true); return of([]); }
        return this.loadTrips().pipe(
          map((rawTrips: IUserTrip[]) => {
            this.tripsLoaded.set(true);
            const trips = rawTrips.map(t => new UserTrip(t));
            return trips;
          })
        );
      }),
      catchError(err => of([]))
    ),
    { initialValue: [] }
  );

  private readonly loadingTripId = signal<string | null>(null);
  private readonly loadingPlanId = signal<string | null>(null);

  readonly trip = toSignal(
    combineLatest([
      toObservable(this.navigationService.tripId),
      toObservable(this.authService.user),
      toObservable(this.authService.authReady)
    ]).pipe(
      // tap(() => this.triggerReset()),
      switchMap(([id, user, ready]) => {
        if (!id || !ready) return of(null);
        return this.loadTrip(id);
      }),
      catchError((err) => {
        console.error('Error loading trip details:', err);
        return of(null);
      })
    ),
    { initialValue: null as Trip | null }
  );

  // plan RAW data fetch
  private readonly planRaw$ = combineLatest([
    toObservable(this.navigationService.planId),
    toObservable(this.authService.authReady),
    toObservable(this.authService.user)
  ]).pipe(
    switchMap(([planId, ready]) => {
      if (!ready) return of(null);
      if (!planId) return of(null);
      if (this.loadingPlanId() === planId) return EMPTY;
      this.loadingPlanId.set(planId);
      const dataSource$: Observable<PlanDataPackage> = defer(() => {
        const requestStartedAt = startLoadTimer();
        logLoadTiming('plan backend request started', { planId });
        const request$ = !environment.useMock
          ? this.apiService.get<PlanDataPackage>(`plans/${planId}`)
          : this.mockService.fetchPlanMockAggregate(planId);
        return request$.pipe(tap(data => logLoadTiming('plan backend response received', {
          planId,
          visits: data.visits.length,
          traverses: data.traverses.length,
        }, requestStartedAt)));
      });
      const uid = this.authService.user()?.uid ?? null;
      const cached$ = from((async () => {
        const cacheReadStartedAt = startLoadTimer();
        logLoadTiming('plan cache read started', { planId });
        const [publicPkg, privatePkg] = await Promise.all([
          this.cache.readPlan(planId), uid ? this.cache.readPlanPrivate(planId, uid) : Promise.resolve(null)
        ]);
        if (!publicPkg) {
          logLoadTiming('plan cache read finished', { planId, found: false }, cacheReadStartedAt);
          return null;
        }
        const role = this.authService.roleConfirmed() ? this.authService.confirmedRole() : null;
        const merged = this.mergePlanPrivate(publicPkg, role && role !== 'owner' && role !== 'member' ? null : privatePkg);
        this.planPackageSources.set(merged, 'cache');
        logLoadTiming('plan cache read finished', {
          planId,
          found: true,
          visits: merged.visits.length,
          traverses: merged.traverses.length,
          privateData: !!privatePkg,
        }, cacheReadStartedAt);
        return merged;
      })());
      const network$ = dataSource$.pipe(
        switchMap(data => this.roleConfirmed$.pipe(
          filter(Boolean), take(1), timeout({ first: 8000 }),
          switchMap(() => from((async () => {
            const role = this.authService.confirmedRole();
            const cacheWriteStartedAt = startLoadTimer();
            await this.cache.writePlan(planId, data, { uid, role });
            logLoadTiming('plan backend data cached', { planId }, cacheWriteStartedAt);
            if (role !== 'owner' && role !== 'member') {
              await this.cache.clearPlanPrivate(planId);
              const publicData = { ...data, traverses: data.traverses.map(t => ({ ...t, cost: undefined, booked_days: undefined, rent_until: undefined, includes_accommodation: undefined, includes_food: undefined, includes_activities: undefined })) } as PlanDataPackage;
              this.planPackageSources.set(publicData, 'backend');
              return publicData;
            }
            this.planPackageSources.set(data, 'backend');
            return data;
          })()))
        )),
        catchError(() => { this.offline.set(true); return EMPTY; })
      );
      return concat(cached$, network$).pipe(
        switchMap(data => data ? of(data) : EMPTY),
        catchError(() => { this.offline.set(true); return EMPTY; }),
        finalize(() => this.loadingPlanId.set(null))
      );
    }),
    catchError(() => of(null)),
    shareReplay(1)
  );

  // plan CONSTRUCTION — waits for both raw plan data AND constructed trip
  readonly plan: Signal<Plan | null> = toSignal(
    combineLatest([toObservable(this.trip), this.planRaw$]).pipe(
      // tap(() => this.triggerReset()),
      map(([trip, planData]) => {
        if (!trip || !planData) return null;
        const key = planData.plan.id;
        const source = this.planPackageSources.get(planData) ?? 'unknown';
        const constructionStartedAt = startLoadTimer();
        const previous = this.shownPlanPackages.get(key);
        const existing = this.shownPlans.get(key);
        if (existing && previous && JSON.stringify(previous) === JSON.stringify(planData)) {
          logLoadTiming('plan objects reused', {
            planId: key,
            source,
            visits: planData.visits.length,
            traverses: planData.traverses.length,
          }, constructionStartedAt);
          return existing;
        }
        logLoadTiming('plan object construction started', {
          planId: key,
          source,
          visits: planData.visits.length,
          traverses: planData.traverses.length,
        });
        const visits    = planData.visits.map(v => new Visit(v, this)); // resolves place from trip via `this`
        const traverses = planData.traverses.map(t => new Traverse(t, this));
        const plan = new Plan(planData.plan, visits, traverses, this);
        this.shownPlanPackages.set(key, planData);
        this.shownPlans.set(key, plan);
        logLoadTiming('plan objects constructed', {
          planId: key,
          source,
          visits: visits.length,
          traverses: traverses.length,
        }, constructionStartedAt);
        return plan;
      })
    ),
    { initialValue: null }
  );

  readonly plans = computed((): UserPlan[] => {
    const activeTrip = this.trip();
    if (!activeTrip) return [];
    const matchedUserTrip = this.trips().find(t => t.id === activeTrip.id);
    return matchedUserTrip ? matchedUserTrip.plans() : [];
  });

  private readonly danglingRentalFixesInFlight = new Set<string>();

  constructor() {
    let previousUserId: string | null | undefined;
    let previousTripId: string | null | undefined;
    effect(() => {
      const tripId = this.navigationService.tripId();
      if (tripId !== previousTripId) {
        this.dataSource.set('none'); this.synced.set(false); this.offline.set(false);
        this.authService.tripSynced.set(false);
        previousTripId = tripId;
      }
    });
    effect(() => {
      const userId = this.authService.user()?.uid;
      const ready = this.authService.authReady();
      if (ready && previousUserId && previousUserId !== userId) {
        const tripId = this.navigationService.tripId();
        if (tripId) this.dropPrivateView(tripId);
        if (!userId) untracked(() => this.resetState());
      }
      if (ready) previousUserId = userId ?? null;
    });

    effect(() => {
      const plan = this.plan();
      if (!plan) return;

      const danglingTraverses = Array.from(plan.traverses().values())
        .filter(t => t.rentUntilDangling() && !this.danglingRentalFixesInFlight.has(t.id));

      if (danglingTraverses.length === 0) return;

      untracked(() => this.fixDanglingRentals(danglingTraverses));
    });
  }

  private fixDanglingRentals(traverses: Traverse[]) {
    traverses.forEach(t => this.danglingRentalFixesInFlight.add(t.id));
    forkJoin(
      traverses.map(t =>
        this.updateTraverse(t.id, { rent_until: null }).pipe(
          defaultIfEmpty(null),
          map(result => ({ traverse: t, result })),
          catchError(() => of({ traverse: t, result: null as ITraverse | null })),
          finalize(() => this.danglingRentalFixesInFlight.delete(t.id))
        )
      )
    ).subscribe(outcomes => {
      const succeeded = outcomes.filter(o => o.result !== null);
      if (succeeded.length === 0) return;

      const names = succeeded.map(o => o.traverse.source.place.name());
      const namesMessage = (succeeded.length === 1) ? names[0] : ((succeeded.length === 2) ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
      const message = succeeded.length === 1
        ? `A tour end was cleared. Please reselect it for ${names[0]}.`
        : `${succeeded.length} tour ends were cleared. Please reselect them for ${namesMessage}.`;

      this.notifierService.notify(message, true);
    });
  }

  refreshTrips() { this.refreshTripsTrigger.update(n => n + 1); }

  private resetState() {
    console.info('User logged out - resetting ID sources');
    this.navigationService.setTripId(null);
    this.navigationService.setPlanId(null);
  }

  private dropPrivateView(tripId: string) {
    const trip = this.shownTrips.get(tripId);
    trip?.expenses.set(new Map()); trip?.placeBookings.set(new Map());
    trip?.routeBookings.set(new Map()); trip?.members.set([]);
    const raw = this.shownTripPackages.get(tripId);
    if (raw) this.shownTripPackages.set(tripId, { ...raw, expenses: [], placeBookings: [], routeBookings: [], members: [] });
    const planId = this.navigationService.planId();
    if (planId) {
      this.shownPlans.get(planId)?.traversesArray().forEach(t => {
        t.cost.set(null); t.booked_days.set(null); t.rent_until.set(null); t.includes_accommodation.set(null); t.includes_food.set(null); t.includes_activities.set(null);
      });
      const planData = this.shownPlanPackages.get(planId);
      if (planData) this.shownPlanPackages.set(planId, {
        ...planData,
        traverses: planData.traverses.map(t => ({ ...t, cost: undefined, booked_days: undefined, rent_until: undefined, includes_accommodation: undefined, includes_food: undefined, includes_activities: undefined }))
      });
    }
  }

  // ── LOAD ─────────────────────────────────────────────────────────────────

  private tripsFromMeta(data: TripsDataPackage, confirmed = false): IUserTrip[] {
    const activeId = this.navigationService.tripId();
    const role = (data.trips.find(t => String(t.id) === String(activeId))?.role as any) ?? null;
    if (confirmed) {
      this.authService.confirmedRole.set(role);
      this.authService.roleConfirmed.set(true);
    }
    if (confirmed && activeId && role !== 'owner' && role !== 'member') {
      void this.cache.clearTripPrivate(activeId);
      const planId = this.navigationService.planId();
      if (planId) void this.cache.clearPlanPrivate(planId);
      this.authService.hintRole.set(null);
      const trip = this.shownTrips.get(activeId);
      if (trip) {
        trip.expenses.set(new Map()); trip.placeBookings.set(new Map());
        trip.routeBookings.set(new Map()); trip.members.set([]);
      }
      this.plan()?.traversesArray().forEach(t => {
        t.cost.set(null); t.booked_days.set(null); t.rent_until.set(null); t.includes_accommodation.set(null); t.includes_food.set(null); t.includes_activities.set(null);
      });
    }
    return data.trips.map(trip => ({
      id: trip.id.toString(), name: trip.name, role: trip.role,
      owner_name: trip.owner_name ?? undefined, priority: trip.priority,
      plans: data.plans.filter((plan: any) => plan.trip_id.toString() === trip.id.toString())
        .map(plan => ({ id: plan.id.toString(), name: plan.name, priority: plan.priority, trip_id: plan.trip_id.toString() }))
        .sort((a, b) => b.priority - a.priority)
    }));
  }

  loadTrips(): Observable<IUserTrip[]> {
    const tripId = this.navigationService.tripId() ?? '';
    const dataSource$: Observable<TripsDataPackage> = !environment.useMock
      ? this.apiService.get<TripsDataPackage>(`trips/${tripId}/meta`)
      : this.mockService.fetchTripsMockAggregate();
    const cached$ = from(this.cache.readMeta(tripId)).pipe(map(meta => meta ? this.tripsFromMeta(meta) : []));
    const network$ = dataSource$.pipe(
      tap(meta => {
        if (!meta.trips.some(t => String(t.id) === String(tripId)) && tripId && !environment.useMock) {
          this.notifierService.notify("This trip doesn't exist.", true);
        }
      }),
      tap(meta => { void this.cache.writeMeta(tripId, meta); }),
      map(meta => this.tripsFromMeta(meta, true)),
      catchError(err => {
        this.offline.set(true);
        if (err?.status === 401 || err?.status === 403) {
          if (tripId) {
            void this.cache.clearTripPrivate(tripId);
            const trip = this.shownTrips.get(tripId);
            trip?.expenses.set(new Map()); trip?.placeBookings.set(new Map());
            trip?.routeBookings.set(new Map()); trip?.members.set([]);
          }
          const activePlanId = this.navigationService.planId();
          if (activePlanId) {
            void this.cache.clearPlanPrivate(activePlanId);
            this.plan()?.traversesArray().forEach(t => {
              t.cost.set(null); t.booked_days.set(null); t.rent_until.set(null); t.includes_accommodation.set(null); t.includes_food.set(null); t.includes_activities.set(null);
            });
          }
          this.authService.confirmedRole.set(null); this.authService.hintRole.set(null);
          this.authService.roleConfirmed.set(true);
        }
        return EMPTY;
      })
    );
    return concat(cached$, network$);
  }

  loadTrip(tripId: string): Observable<Trip> {
    if (this.loadingTripId() === tripId) return EMPTY;
    this.loadingTripId.set(tripId);
    logLoadTiming('trip load started', { tripId });

    const dataSource$: Observable<TripDataPackage> = defer(() => {
      const requestStartedAt = startLoadTimer();
      logLoadTiming('trip backend request started', { tripId });
      const request$ = !environment.useMock
        ? this.apiService.get<TripDataPackage>(`trips/${tripId}`)
        : this.mockService.fetchTripMockAggregate(tripId);
      return request$.pipe(tap(data => logLoadTiming('trip backend response received', {
        tripId,
        countries: data.countries.length,
        places: data.places.length,
        routes: data.routes.length,
        activities: data.activities.length,
        expenses: data.expenses?.length ?? 0,
      }, requestStartedAt)));
    });

    const uid = this.authService.user()?.uid ?? null;
    const cached$ = from((async () => {
      const cacheReadStartedAt = startLoadTimer();
      logLoadTiming('trip cache read started', { tripId });
      const [publicPkg, privateRecord] = await Promise.all([
        this.cache.readTrip(tripId),
        uid ? this.cache.readTripPrivate(tripId, uid) : Promise.resolve(null)
      ]);
      if (!publicPkg) {
        logLoadTiming('trip cache read finished', { tripId, found: false }, cacheReadStartedAt);
        return null;
      }
      const confirmedRole = this.authService.roleConfirmed() ? this.authService.confirmedRole() : null;
      const allowedPrivate = confirmedRole && confirmedRole !== 'owner' && confirmedRole !== 'member' ? null : privateRecord;
      if (allowedPrivate) this.authService.hintRole.set(allowedPrivate.role);
      else this.authService.hintRole.set(null);
      const merged = { ...publicPkg, ...(allowedPrivate?.data ?? {}), expenses: allowedPrivate?.data.expenses ?? [], placeBookings: allowedPrivate?.data.placeBookings ?? [], routeBookings: allowedPrivate?.data.routeBookings ?? [], members: allowedPrivate?.data.members ?? [] } as TripDataPackage;
      logLoadTiming('trip cache read finished', {
        tripId,
        found: true,
        privateData: !!allowedPrivate,
        places: merged.places.length,
        routes: merged.routes.length,
      }, cacheReadStartedAt);
      return merged;
    })()).pipe(
      map(pkg => {
        if (!pkg) return null;
        this.dataSource.set('cache'); this.synced.set(false); this.offline.set(false);
        this.shownTripPackages.set(tripId, pkg);
        const constructionStartedAt = startLoadTimer();
        logLoadTiming('cached trip object construction started', { tripId });
        const trip = this.buildTrip(pkg);
        this.shownTrips.set(tripId, trip);
        logLoadTiming('cached trip objects constructed', {
          tripId,
          countries: pkg.countries.length,
          places: pkg.places.length,
          routes: pkg.routes.length,
          activities: pkg.activities.length,
          seasons: pkg.seasons.length,
          countryNotes: pkg.countryNotes.length,
          placeNotes: pkg.placeNotes.length,
          routeNotes: pkg.routeNotes.length,
          expenses: pkg.expenses?.length ?? 0,
          placeBookings: pkg.placeBookings?.length ?? 0,
          routeBookings: pkg.routeBookings?.length ?? 0,
          members: pkg.members?.length ?? 0,
        }, constructionStartedAt);
        return trip;
      }),
      filter((trip): trip is Trip => trip !== null)
    );
    const network$ = dataSource$.pipe(
      switchMap(data => this.roleConfirmed$.pipe(
        filter(Boolean), take(1), timeout({ first: 8000 }),
        switchMap(() => from((async () => {
          const role = this.authService.confirmedRole();
          const cacheWriteStartedAt = startLoadTimer();
          await this.cache.writeTrip(tripId, data, { uid, role });
          logLoadTiming('trip backend data cached', { tripId }, cacheWriteStartedAt);
          if (role !== 'owner' && role !== 'member') {
            await this.cache.clearTripPrivate(tripId);
            this.authService.hintRole.set(null);
            data = { ...data, expenses: [], placeBookings: [], routeBookings: [], members: [] };
          }
          const previous = this.shownTripPackages.get(tripId);
          let trip = this.shownTrips.get(tripId);
          const publicChanged = !previous || JSON.stringify(splitPackage(previous).public) !== JSON.stringify(splitPackage(data).public);
          const privateChanged = !previous || JSON.stringify(splitPackage(previous).private) !== JSON.stringify(splitPackage(data).private);
          if (!trip || publicChanged || privateChanged) {
            const constructionStartedAt = startLoadTimer();
            logLoadTiming('backend trip object construction started', { tripId });
            trip = this.buildTrip(data);
            this.shownTrips.set(tripId, trip);
            this.shownTripPackages.set(tripId, data);
            logLoadTiming('backend trip objects constructed', {
              tripId,
              countries: data.countries.length,
              places: data.places.length,
              routes: data.routes.length,
              activities: data.activities.length,
              seasons: data.seasons.length,
              countryNotes: data.countryNotes.length,
              placeNotes: data.placeNotes.length,
              routeNotes: data.routeNotes.length,
              expenses: data.expenses?.length ?? 0,
              placeBookings: data.placeBookings?.length ?? 0,
              routeBookings: data.routeBookings?.length ?? 0,
              members: data.members?.length ?? 0,
            }, constructionStartedAt);
          } else {
            logLoadTiming('backend trip objects reused', {
              tripId,
              places: data.places.length,
              routes: data.routes.length,
            });
          }
          this.synced.set(true); this.offline.set(false); this.dataSource.set('network');
          this.authService.tripSynced.set(true);
          return trip;
        })()))
      )),
      catchError(err => {
        if (err?.status === 401 || err?.status === 403) {
          void this.cache.clearTripPrivate(tripId);
          const planId = this.navigationService.planId();
          if (planId) void this.cache.clearPlanPrivate(planId);
          this.authService.hintRole.set(null);
          this.authService.confirmedRole.set(null);
          const cachedTrip = this.shownTrips.get(tripId);
          cachedTrip?.expenses.set(new Map()); cachedTrip?.placeBookings.set(new Map());
          cachedTrip?.routeBookings.set(new Map()); cachedTrip?.members.set([]);
        }
        this.offline.set(true); this.authService.tripSynced.set(false);
        return this.shownTrips.has(tripId) ? of(this.shownTrips.get(tripId)!) : throwError(() => err);
      })
    );
    return new Observable<Trip>(subscriber => {
      const subscription = concat(cached$, network$).subscribe(subscriber);
      return () => { this.loadingTripId.set(null); subscription.unsubscribe(); };
    });
  }

  private mergePlanPrivate(publicPkg: PlanDataPackage, privatePkg: Partial<PlanDataPackage> | null): PlanDataPackage {
    const byId = (privatePkg as any)?.traverses ?? {};
    return {
      ...publicPkg,
      traverses: publicPkg.traverses.map(t => ({ ...t, ...(t.id ? byId[t.id] ?? {} : {}) }))
    };
  }

  private buildTrip(data: TripDataPackage): Trip {
    const members = (data.members ?? []).map(m => new TripMember(m, this));
    const countries = data.countries.map(c => new Country(c, this));
    const countryNotes = data.countryNotes.map(n => new CountryNote(n, this));
    const seasons = data.seasons.map((s: any) => new Season(s, this));
    const places = data.places.map(p => new Place({ ...p, lng: p.lat, lat: p.lng }, this));
    const activities = data.activities.map(a => new Activity(a, this));
    const placeNotes = data.placeNotes.map(n => new PlaceNote(n, this));
    const routes = data.routes.map((r: any) => new Route({ ...r, target: r.destination }, this));
    const routeNotes = data.routeNotes.map(n => new RouteNote(n, this));
    const expenses = (data.expenses ?? []).map(e => new Expense(e, this));
    const placeBookings = (data.placeBookings ?? []).map(b => new PlaceBooking(b, this));
    const routeBookings = (data.routeBookings ?? []).map(b => new RouteBooking(b, this));
    return new Trip(data.trip, members, countries, countryNotes, seasons, places, activities, placeNotes, routes, routeNotes, expenses, placeBookings, routeBookings, this);
  }

  loadPlan(planId: string): Observable<Plan> {
    if (this.loadingPlanId() === planId) return EMPTY;
    this.loadingPlanId.set(planId);

    const dataSource$: Observable<PlanDataPackage> = !environment.useMock
      ? this.apiService.get<PlanDataPackage>(`plans/${planId}`)
      : this.mockService.fetchPlanMockAggregate(planId);

    return dataSource$.pipe(
      map(data => {
        const visits    = data.visits.map(v => new Visit(v, this));
        const traverses = data.traverses.map(t => new Traverse(t, this));
        return new Plan(data.plan, visits, traverses, this);
      }),
      finalize(() => this.loadingPlanId.set(null))
    );
  }

  // ── TRIPS ─────────────────────────────────────────────────────────────────

  addTrip(): Observable<{trip_id: string, plan_id: string, name: string}> {
    return this.persist(
      this.apiService.post<any>('trips', {}),
      () => this.refreshTrips(), // so the new trip appears in the summary/sidebar
      { message: `New trip created.` }
    ).pipe(
      map(saved => ({ trip_id: saved.trip_id, plan_id: saved.plan_id, name: saved.name }))
    );
  }

  removeTrip(trip_id: string): Observable<void> {
    return this.persist(
      this.apiService.delete<void>(`trips/${trip_id}`),
      () => {
        // 1. If the currently active trip is the one being deleted, clear navigation state
        if (trip_id === this.trip()?.id) {
          this.navigationService.setTripId(null);
          this.navigationService.setPlanId(null);
        }

        // 2. Trigger a refresh so the trips signal updates and removes the trip from the list
        this.refreshTrips();
      },
      { message: 'Trip successfully removed.' }
    );
  }

  updateTrip(id: string, updates: UpdateTrip): Observable<ITrip> {
    const trip = this.trips().find(t => t.id === id);
    if (!trip) return throwError(() => new Error('Cannot update trip: Trip missing.'));
    if (!hasChanges(trip, updates)) return EMPTY;

    return this.patchAndPersist<ITrip, UpdateTrip>(
      `trips/${id}`,
      updates,
      () => trip.update(updates),
      { message: 'Trip updated.' }
    );
  }

  // ── TRIP MEMBERS ──────────────────────────────────────────────────────────

  updateTripMember(id: string, updates: UpdateUserTrip): Observable<IUserTrip> {
    const [tripId, userId] = id.split('|');
    const userTrip = this.trips().find(t => t.id === tripId);
    if (!userTrip) return throwError(() => new Error('Cannot update trip member: Trip missing.'));

    const member = this.trip()?.members().find(m => m.id === userId);
    const target = 'priority' in updates ? userTrip : member; // priority → own trip entry, role → member
    if (!target) return throwError(() => new Error('Cannot update trip member: Member missing.'));
    if (!hasChanges(target, updates)) return EMPTY;

    return this.patchAndPersist<IUserTrip, UpdateUserTrip>(
      `trip_members/${id}`,
      updates,
      () => {
        if ('priority' in updates) {
          userTrip.update(updates)
        } else if ('role' in updates) {
          const updatedMember = this.trip()!.members().find(m => m.id === userId)!;
          updatedMember.update(updates);
        }
      },
      { message: 'Trip member updated.' }
    );
  }

  removeTripMember(id: string): Observable<void> {
    const parts = id.split('|');
    const tripId = parts[0];
    const userId = parts[1];
    return this.persist(
      this.apiService.delete<void>(`trip_members/${id}`),
      () => {
        this.trip()?.removeMember(userId);
      },
      { message: 'Trip member removed.' }
    );
  }

  // ── PLANS ─────────────────────────────────────────────────────────────────

  addPlan(tripId: string): Observable<{plan_id: string, name: string}> {
    return this.persist(
      this.apiService.post<any>('plans', { trip_id: tripId }),
      () => this.refreshTrips(), // so the new plan appears in the summary/sidebar
      { message: `New plan created.` }
    ).pipe(
      map(saved => ({ plan_id: saved.id, name: saved.name }))
    );
  }

  removePlan(plan_id: string): Observable<void> {
    const currentTrip = this.trip();
    const currentPlan = this.plan();

    return this.persist(
      this.apiService.delete<void>(`plans/${plan_id}`),
      () => {
        // 1. If the currently active plan is the one being deleted, clear navigation state
        if (currentTrip && currentPlan?.id === plan_id) {
          // Find remaining plans for this trip excluding the deleted one
          const userTrip = this.trips().find(t => t.id === currentTrip.id);
          const remainingPlans = userTrip ? userTrip.plans().filter(p => p.id !== plan_id) : [];

          if (remainingPlans.length > 0) {
            // Find the plan with the lowest priority value
            const lowestPriorityPlan = remainingPlans.reduce((prev, curr) =>
              curr.priority() < prev.priority() ? curr : prev
            );

            // Navigate to the next lowest-priority plan
            this.router.navigate(['trip', currentTrip.id, lowestPriorityPlan.id]);
          } else {
            // No plans left in this trip, clear plan ID (keep tripId or clear both per your preference)
            this.navigationService.setPlanId(null);
          }
        }

        // 2. Trigger a refresh so the trips signal updates and removes the trip from the list
        this.refreshTrips();
      },
      { message: 'Plan successfully removed.' }
    );
  }

  duplicatePlan(id: string): Observable<{plan_id: string, name: string}> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot duplicate plan: Trip missing.'));
    const userTrip = this.trips().find(t => t.id === currentTrip.id);
    const plan = userTrip?.plans().find(p => p.id === id);
    if (!plan) return throwError(() => new Error('Cannot duplicate plan: Plan not found.'));

    return this.persist(
      this.apiService.post<any>(`plans/${id}/duplicate`, {}),
      () => this.refreshTrips(), // so the new trip appears in the summary/sidebar
      { message: `Plan ${plan.name()} duplicated.` }
    ).pipe(
      map(saved => ({ plan_id: saved.id, name: saved.name }))
    );
  }

  updatePlanSilently(id: string, updates: PersistentUpdatePlan) {
    if (this.authService.isPublicMode()) {
      return;
    }

    const currentPlan = this.plan();
    if (currentPlan && currentPlan.id === id) {
      if (!hasChanges(currentPlan, updates)) return;
      currentPlan.update(updates);
    }
    this.apiService.fireAndForget(`plans/${id}`, updates);
  }

  updatePlan(id: string, updates: UpdatePlan): Observable<IPlan> {
    const plan = this.plans().find(p => p.id === id);
    if (!plan) return throwError(() => new Error('Cannot update plan: Plan not found.'));
    if (!hasChanges(plan, updates)) return EMPTY;


    return this.patchAndPersist<IPlan, UpdatePlan>(
      `plans/${id}`,
      updates,
      () => { plan.update(updates) },
      { message: 'Plan updated.' }
    );
  }

  updateCurrentPlan(updates: UpdatePlan): Observable<IPlan> {
    const plan = this.plan();
    if (!plan) return throwError(() => new Error('Cannot update current plan: Plan missing.'));
    if (!hasChanges(plan, updates)) return EMPTY;

    return this.patchAndPersist<IPlan, UpdatePlan>(
      `plans/${plan.id}`,
      updates,
      () => { plan.update(updates) },
      { message: 'Plan updated.' }
    );
  }

  // ── COUNTRIES ─────────────────────────────────────────────────────────────

  updateCountry(id: string, updates: UpdateCountry): Observable<ICountry> {
    const country = this.trip()?.countries().get(id);
    if (!country) return throwError(() => new Error('Cannot update country: Country missing.'));
    if (!hasChanges(country, updates)) return EMPTY;

    return this.patchAndPersist<ICountry, UpdateCountry>(
      `trip_countries/${this.trip()!.id}|${id}`,
      updates,
      () => country.update(updates),
      { message: 'Country updated.' }
    );
  }

  // ── PLACES ────────────────────────────────────────────────────────────────

  addPlace(placeData: { name: string, lat: number, lng: number, countryName: string }): Observable<IPlace> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot add place: Trip missing.'));

    const countryResolver$: Observable<Partial<ICountry>> = !environment.useMock
      ? of({ name: placeData.countryName })
      : this.mockService.resolveCountryMock(placeData.countryName);

    return countryResolver$.pipe(
      switchMap(country => {
        const newPlace: any = {
          ...placeData,
          lat: placeData.lng,
          lng: placeData.lat,
          countryName: placeData.countryName,
          trip_id: currentTrip.id
        };
        if (environment.useMock && country.id) {
          newPlace.country_id = country.id;
        }
        return this.persist(
          this.apiService.post<IPlace>('places', newPlace),
          (saved) => {
            if (!currentTrip.countries().has(saved.country_id)) {
              currentTrip.addCountry(new Country({id: saved.country_id, name: placeData.countryName}, this));
            }
            currentTrip.addPlace(new Place({...saved, lat: saved.lng, lng: saved.lat}, this));
          },
          { message: `${placeData.name} added to your trip.` }
        );
      })
    );
  }

  removePlace(place: Place): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove place: Trip missing.'));

    return this.persist(
      this.apiService.delete<void>(`places/${place.id}`),
      () => {
        const { activityIds, placeNoteIds, routeIds, routeNoteIds, visitIds, traverseIds } =
          currentTrip.removePlace(place);
        if (environment.useMock) {
          this.mockService.cleanupMockOrphans(activityIds, placeNoteIds, routeIds, routeNoteIds, visitIds, traverseIds);
        }
      },
      { message: `${place.name()} removed.` }
    );
  }

  updatePlace(id: string, updates: UpdatePlace): Observable<IPlace> {
    const place = this.trip()?.places().get(id);
    if (!place) return throwError(() => new Error('Cannot update place: Place missing.'));
    if (!hasChanges(place, updates)) return EMPTY;

    return this.patchAndPersist<IPlace, UpdatePlace>(
      `places/${id}`,
      updates,
      () => place.update(updates),
      { message: 'Place updated.' }
    );
  }

  // ── VISITS ────────────────────────────────────────────────────────────────

  addVisit(placeId: string): Observable<Visit> {
    const currentTrip = this.trip();
    const currentPlan = this.plan();
    if (!currentTrip || !currentPlan || !currentTrip.places().has(placeId)) {
      return throwError(() => new Error('Cannot add visit: Trip, Plan, or Place missing.'));
    }
    const place = currentTrip.places().get(placeId);
    const newVisitData: NewVisit = { place_id: placeId, plan_id: currentPlan.id, nights: 0, included: true };

    return this.persist(
      this.apiService.post<IVisit>('visits', newVisitData),
      (saved) => currentPlan.addVisit(new Visit(saved, this)),
      { message: `${place?.name()} added to plan.` }
    ).pipe(
      map(saved => new Visit(saved, this))
    );
  }

  removeVisit(visit: Visit): Observable<void> {
    const currentPlan = this.plan();
    if (!currentPlan) return throwError(() => new Error('Cannot remove visit: Plan missing.'));

    return this.persist(
      this.apiService.delete<void>(`visits/${visit.id}`),
      () => {
        const { traverseIds } = currentPlan.removeVisit(visit);
        if (environment.useMock) {
          this.mockService.cleanupMockOrphans([], [], [], [], [], traverseIds);
        }
      },
      { message: 'Visit removed from plan.' }
    );
  }

  updateVisit(id: string, updates: UpdateVisit): Observable<IVisit> {
    const visit = this.plan()?.visits().get(id);
    if (!visit) return throwError(() => new Error('Cannot update visit: Visit not found.'));
    if (!hasChanges(visit, updates)) return EMPTY;
  
    return this.patchAndPersist<IVisit, UpdateVisit>(
      `visits/${id}`,
      updates,
      () => visit.update(updates)
    );
  }

  // ── ROUTES ────────────────────────────────────────────────────────────────
  private straightLineRoute(source: { lat: number; lng: number }, target: { lat: number; lng: number }): string {
    return JSON.stringify([[source.lng, source.lat], [target.lng, target.lat]]);
  }

  addRoute(sourceId: string, targetId: string, type: RouteType, distance?: number, duration?: number,
    estimated_cost?: number | null, estimated_cost_tour?: number | null, estimated_cost_tour_basis?: TourCostBasis): Observable<Route> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot add route: Trip missing.'));
    const source = currentTrip.places().get(sourceId);
    const target = currentTrip.places().get(targetId);
    if (!source || !target) return throwError(() => new Error('Cannot add route: Source or target place missing.'));

    const existingRoute = Array.from(currentTrip.routes().values())
      .find(r => r.sourceId === sourceId && r.targetId === targetId && r.type() === type);
    if (existingRoute) return of(existingRoute);

    const isLandMode = LAND_MODES.includes(type);

    const routeData$: Observable<{ route: string; distance: number; duration: number }> = isLandMode
      ? this.routingService.getDirections([source.lat, source.lng], [target.lat, target.lng], type!).pipe(
          map(geo => ({ route: JSON.stringify(geo.geometry), distance: geo.distance, duration: geo.duration })),
          catchError(() => of({ route: this.straightLineRoute(source, target), distance: distance ?? 0, duration: duration ?? 0 }))
        )
      : of({ route: this.straightLineRoute(source, target), distance: distance ?? 0, duration: duration ?? 0 });

    return routeData$.pipe(
      switchMap(({ route, distance, duration }) => {
        const newRouteData: any = {
          source: sourceId,
          destination: targetId,
          trip_id: currentTrip.id,
          type,
          distance,
          duration,
          estimated_cost: estimated_cost ?? null,
          estimated_cost_tour: estimated_cost_tour ?? null,
          estimated_cost_tour_basis: estimated_cost_tour_basis ?? 'daily',
          nights: 0,
          route, actual_cost: 0, paid: false
        };

        return this.persist(
          this.apiService.post<IRoute>('routes', newRouteData),
          (saved) => currentTrip.addRoute(new Route(saved, this)),
          { message: `Route from ${source.name()} to ${target.name()} added.` }
        ).pipe(
          map(saved => new Route(saved, this))
        );
      })
    );
  }

  removeRoute(route: Route): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove route: Trip missing.'));

    return this.persist(
      this.apiService.delete<void>(`routes/${route.id}`),
      () => {
        const { routeNoteIds, traverseIds } = currentTrip.removeRoute(route);
        if (environment.useMock) {
          this.mockService.cleanupMockOrphans([], [], [], routeNoteIds, [], traverseIds);
        }
      },
      { message: 'Route removed.' }
    );
  }

  updateRoute(id: string, updates: UpdateRoute): Observable<IRoute> {
    const route = this.trip()?.routes().get(id);
    if (!route) return throwError(() => new Error('Cannot update route: Route not found.'));
    if (!hasChanges(route, updates)) return EMPTY;

    const needsEnrichment = !!(updates.type && LAND_MODES.includes(updates.type) && !LAND_MODES.includes(route.type()));
    const enrichment$: Observable<UpdateRoute> = needsEnrichment
      ? this.enrichRouteUpdates(route, updates)
      : of(updates);

    return enrichment$.pipe(
      switchMap(finalUpdates => {
        return this.patchAndPersist<IRoute, UpdateRoute>(
            `routes/${id}`,
            finalUpdates,
            () => route.update(finalUpdates),
            { message: 'Route updated.' }
          )
        }
      )
    );
  }

  private enrichRouteUpdates(route: Route, updates: UpdateRoute): Observable<UpdateRoute> {
    const source = route.source;
    const target = route.target;
    if (!source || !target) return of(updates);

    return this.routingService.getDirections(
      [source.lat, source.lng],
      [target.lat, target.lng],
      updates.type!
    ).pipe(
      map(geo => ({
        ...updates,
        route: JSON.stringify(geo.geometry),
        distance: geo.distance,
        duration: geo.duration
      })),
      catchError(() => of(updates))
    );
  }

  // ── TRAVERSES ─────────────────────────────────────────────────────────────

  addTraverse(sourceVisitId: string, targetVisitId: string, routeId: string, priority: number): Observable<Traverse> {
    const currentTrip = this.trip();
    const currentPlan = this.plan();
    if (!currentTrip || !currentPlan ||
        !currentTrip.routes().has(routeId) ||
        !currentPlan.visits().has(sourceVisitId) ||
        !currentPlan.visits().has(targetVisitId)) {
      return throwError(() => new Error('Cannot add traverse: Trip, Plan, Route, or connecting Visits missing.'));
    }

    const newTraverseData: NewTraverse = {
      source_visit_id: sourceVisitId,
      target_visit_id: targetVisitId,
      route_id: routeId,
      plan_id: currentPlan.id,
      priority,
      rent_until: null, includes_accommodation: null, includes_food: null, includes_activities: null,
      cost: 0, booked_days: 0
    };

    return this.persist(
      this.apiService.post<ITraverse>('traverses', newTraverseData),
      (saved) => currentPlan.addTraverse(new Traverse(saved, this))
    ).pipe(
      map(saved => new Traverse(saved, this))
    );
  }

  removeTraverse(traverse: Traverse): Observable<void> {
    const currentPlan = this.plan();
    if (!currentPlan) return throwError(() => new Error('Cannot remove traverse: Plan missing.'));

    return this.persist(
      this.apiService.delete<void>(`traverses/${traverse.id}`),
      () => currentPlan.removeTraverse(traverse)
    );
  }

  updateTraverse(id: string, updates: UpdateTraverse): Observable<ITraverse> {
    const traverse = this.plan()?.traverses().get(id);
    if (!traverse) return throwError(() => new Error(`Traverse ${id} not found`));
    const patch = { ...updates };
    if (patch.rent_until) {
      if (traverse.includes_accommodation() == null) patch.includes_accommodation = false;
      if (traverse.includes_food() == null) patch.includes_food = false;
      if (traverse.includes_activities() == null) patch.includes_activities = false;
    }
    if (!hasChanges(traverse, patch)) return EMPTY;

    return this.patchAndPersist<ITraverse, UpdateTraverse>(
      `traverses/${id}`,
      patch,
      () => traverse.update(patch)
    );
  }

  // ── ACTIVITIES ────────────────────────────────────────────────────────────

  addActivity(placeId: string, description: string = ''): Observable<Activity> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.places().has(placeId)) {
      return throwError(() => new Error('Cannot add activity: Trip or Place missing.'));
    }
    const newActivityData: NewActivity = {
      place_id: placeId, trip_id: currentTrip.id,
      description, category: 'undefined', status: 'planned', estimated_cost: 0
    };

    return this.persist(
      this.apiService.post<IActivity>('activities', newActivityData),
      (saved) => currentTrip.addActivity(new Activity(saved, this)),
      { message: 'Activity added.' }
    ).pipe(
      map(saved => new Activity(saved, this))
    );
  }

  removeActivity(activity: Activity): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove activity: Trip missing.'));

    return this.persist(
      this.apiService.delete<void>(`activities/${activity.id}`),
      () => currentTrip.removeActivity(activity),
      { message: 'Activity removed.' }
    );
  }

  updateActivity(id: string, updates: UpdateActivity): Observable<IActivity> {
    const activity = this.trip()?.activities().get(id);
    if (!activity) return throwError(() => new Error(`Activity ${id} not found`));

    const normalized = this.normalizeCosts(updates);
    if (!hasChanges(activity, normalized)) return EMPTY;

    return this.patchAndPersist<IActivity, UpdateActivity>(
      `activities/${id}`,
      normalized,
      () => activity.update(normalized)
    );
  }

  fetchActivityDescriptions(placeId: string): Observable<{id: string, description: string}[]> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.places().has(placeId)) {
      console.error('Cannot fetch activity descriptions: Trip or Place missing.');
      return of([]);
    }
    return this.persist(
      this.apiService.get<{id: string, description: string}[]>(`activities/${placeId}/place`),
      (descriptions) => {
        descriptions.forEach(d => currentTrip.activities().get(d.id)?.update({ description: d.description }));
      }
    );
  }

  // ── PLACE NOTES ───────────────────────────────────────────────────────────

  addPlaceNote(placeId: string, description: string = ''): Observable<PlaceNote> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.places().has(placeId)) {
      return throwError(() => new Error('Cannot add place note: Trip or Place missing.'));
    }
    const newPlaceNoteData: NewPlaceNote = {
      place_id: placeId, trip_id: currentTrip.id,
      description, category: 'undefined', status: 'planned', estimated_cost: 0
    };

    return this.persist(
      this.apiService.post<IPlaceNote>('place_notes', newPlaceNoteData),
      (saved) => currentTrip.addPlaceNote(new PlaceNote(saved, this)),
      { message: 'Note added.' }
    ).pipe(
      map(saved => new PlaceNote(saved, this))
    );
  }

  removePlaceNote(placeNote: PlaceNote): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove place note: Trip missing.'));

    return this.persist(
      this.apiService.delete<void>(`place_notes/${placeNote.id}`),
      () => currentTrip.removePlaceNote(placeNote),
      { message: 'Note removed.' }
    );
  }

  updatePlaceNote(id: string, updates: UpdatePlaceNote): Observable<IPlaceNote> {
    const placeNote = this.trip()?.placeNotes().get(id);
    if (!placeNote) return throwError(() => new Error(`Place note ${id} not found`));
    const normalized = this.normalizeCosts(updates);
    if (!hasChanges(placeNote, normalized)) return EMPTY;

    return this.patchAndPersist<IPlaceNote, UpdatePlaceNote>(
      `place_notes/${id}`,
      normalized,
      () => placeNote.update(normalized)
    );
  }

  fetchPlaceNoteDescriptions(placeId: string): Observable<{id: string, description: string}[]> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.places().has(placeId)) {
      console.error('Cannot fetch place note descriptions: Trip or Place missing.');
      return of([]);
    }
    return this.persist(
      this.apiService.get<{id: string, description: string}[]>(`place_notes/${placeId}/place`),
      (descriptions) => {
        descriptions.forEach(d => currentTrip.placeNotes().get(d.id)?.description.set(d.description));
      }
    );
  }

  // ── COUNTRY NOTES ─────────────────────────────────────────────────────────

  addCountryNote(countryId: string, description: string = ''): Observable<CountryNote> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.countries().has(countryId)) {
      return throwError(() => new Error('Cannot add country note: Trip or Country missing.'));
    }
    const newCountryNoteData: NewCountryNote = {
      country_id: countryId, trip_id: currentTrip.id,
      description, category: 'undefined', status: 'planned', estimated_cost: 0
    };

    return this.persist(
      this.apiService.post<ICountryNote>('country_notes', newCountryNoteData),
      (saved) => currentTrip.addCountryNote(new CountryNote(saved, this)),
      { message: 'Country note added.' }
    ).pipe(
      map(saved => new CountryNote(saved, this))
    );
  }

  removeCountryNote(countryNote: CountryNote): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove country note: Trip missing.'));

    return this.persist(
      this.apiService.delete<void>(`country_notes/${countryNote.id}`),
      () => currentTrip.removeCountryNote(countryNote),
      { message: 'Country note removed.' }
    );
  }

  updateCountryNote(id: string, updates: UpdateCountryNote): Observable<ICountryNote> {
    const countryNote = this.trip()?.countryNotes().get(id);
    if (!countryNote) return throwError(() => new Error(`Country note ${id} not found`));
    const normalized = this.normalizeCosts(updates);
    if (!hasChanges(countryNote, normalized)) return EMPTY;

    return this.patchAndPersist<ICountryNote, UpdateCountryNote>(
      `country_notes/${id}`,
      normalized,
      () => countryNote.update(normalized)
    );
  }

  fetchCountryNoteDescriptions(countryId: string): Observable<{id: string, description: string}[]> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.countries().has(countryId)) {
      console.error('Cannot fetch country note descriptions: Trip or Country missing.');
      return of([]);
    }
    return this.persist(
      this.apiService.get<{id: string, description: string}[]>(`country_notes/${countryId}/country`),
      (descriptions) => {
        descriptions.forEach(d => currentTrip.countryNotes().get(d.id)?.description.set(d.description));
      }
    );
  }

  // ── ROUTE NOTES ───────────────────────────────────────────────────────────

  addRouteNote(routeId: string, description: string = ''): Observable<RouteNote> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.routes().has(routeId)) {
      return throwError(() => new Error('Cannot add route note: Trip or Route missing.'));
    }
    const newRouteNoteData: NewRouteNote = {
      route_id: routeId, trip_id: currentTrip.id, description
    };

    return this.persist(
      this.apiService.post<IRouteNote>('route_notes', newRouteNoteData),
      (saved) => currentTrip.addRouteNote(new RouteNote(saved, this)),
      { message: 'Route note added.' }
    ).pipe(
      map(saved => new RouteNote(saved, this))
    );
  }

  removeRouteNote(routeNote: RouteNote): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove route note: Trip missing.'));

    return this.persist(
      this.apiService.delete<void>(`route_notes/${routeNote.id}`),
      () => currentTrip.removeRouteNote(routeNote),
      { message: 'Route note removed.' }
    );
  }

  updateRouteNote(id: string, updates: UpdateRouteNote): Observable<IRouteNote> {
    const routeNote = this.trip()?.routeNotes().get(id);
    if (!routeNote) return throwError(() => new Error(`Route note ${id} not found`));
    if (!hasChanges(routeNote, updates)) return EMPTY;

    return this.patchAndPersist<IRouteNote, UpdateRouteNote>(
      `route_notes/${id}`,
      updates,
      () => routeNote.update(updates)
    );
  }

  fetchRouteNoteDescriptions(routeId: string): Observable<{id: string, description: string}[]> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.routes().has(routeId)) {
      console.error('Cannot fetch route note descriptions: Trip or Route missing.');
      return of([]);
    }
    return this.persist(
      this.apiService.get<{id: string, description: string}[]>(`route_notes/${routeId}/route`),
      (descriptions) => {
        descriptions.forEach(d => currentTrip.routeNotes().get(d.id)?.description.set(d.description));
      }
    );
  }

  // ── EXPENSES ──────────────────────────────────────────────────────────────

  addExpense(payload: NewExpense): Observable<Expense> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot add expense: Trip missing.'));

    return this.persist(
      this.apiService.post<IExpense>('expenses', payload),
      (saved) => currentTrip.addExpense(new Expense(saved, this)),
      { message: 'Payment added.' }
    ).pipe(
      map(saved => new Expense(saved, this))
    );
  }

  removeExpense(expense: Expense): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove expense: Trip missing.'));

    return this.persist(
      this.apiService.delete<void>(`expenses/${expense.id}`),
      () => currentTrip.removeExpense(expense),
      { message: 'Payment removed.' }
    );
  }

  updateExpense(id: string, updates: UpdateExpense): Observable<IExpense> {
    const expense = this.trip()?.expenses().get(id);
    if (!expense) return throwError(() => new Error(`Expense ${id} not found`));
    if (!hasChanges(expense, updates)) return EMPTY;

    return this.patchAndPersist<IExpense, UpdateExpense>(
      `expenses/${id}`,
      updates,
      () => expense.update(updates),
      { message: 'Payment updated.' }
    );
  }

  fetchExpenseDetails(ownerId: string, ownerType: ExpenseOwnerType): Observable<IExpense[]> {
    const currentTrip = this.trip();
    if (!currentTrip) return of([]);

    return this.persist(
      this.apiService.get<IExpense[]>(`expenses/${ownerId}/${ownerType}`),
      (expenses) => {
        expenses.forEach(e => {
          const existing = currentTrip.expenses().get(e.id);
          if (existing) {
            existing.update(e);
          } else {
            currentTrip.addExpense(new Expense(e, this));
          }
        });
      }
    );
  }

  // ── PLACE BOOKINGS ────────────────────────────────────────────────────────

  addPlaceBooking(placeId: string): Observable<PlaceBooking> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.places().has(placeId)) {
      console.error('Cannot add place booking: Trip or Place missing.');
      return throwError(() => new Error(`Cannot add place booking: Trip or Place missing.`));
    }
    const place = currentTrip.places().get(placeId);
    const payload: NewPlaceBooking = {
      place_id: placeId, trip_id: currentTrip.id,
      check_in: null, check_out: null, final_price: 1, food_pct: 0,
      cancel_before: null, pay_by: null, is_tentative: false,
    };

    return this.persist(
      this.apiService.post<IPlaceBooking>('place_bookings', payload),
      (saved) => currentTrip.addPlaceBooking(new PlaceBooking(saved, this)),
      { message: `Booking added for ${place?.name()}.` }
    ).pipe(
      map(saved => new PlaceBooking(saved, this))
    );
  }

  removePlaceBooking(booking: PlaceBooking): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove place booking: Trip missing.'));

    const request$ = this.apiService.delete<void>(`place_bookings/${booking.id}`).pipe(
      catchError(err => {
        if (err.status !== 409) return throwError(() => err);
        this.notifierService.notify(
          err.error?.message ?? 'Cannot delete booking — payments are linked to it. Remove them first.',
          true
        );
        return EMPTY;
      })
    );

    return this.persist(
      request$,
      () => currentTrip.removePlaceBooking(booking),
      { message: 'Booking removed.' }
    );
  }

  updatePlaceBooking(id: string, updates: UpdatePlaceBooking): Observable<IPlaceBooking> {
    const booking = this.trip()?.placeBookings().get(id);
    if (!booking) return throwError(() => new Error(`Place booking ${id} not found`));
    if (!hasChanges(booking, updates)) return EMPTY;

    return this.patchAndPersist<IPlaceBooking, UpdatePlaceBooking>(
      `place_bookings/${id}`,
      updates,
      () => booking.update(updates),
      { message: 'Booking updated.' }
    );
  }

  fetchPlaceBookingDetails(placeId: string): Observable<IPlaceBooking[]> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.places().has(placeId)) {
      console.error('Cannot fetch place booking details: Trip or Place missing.');
      return throwError(() => new Error('Cannot fetch place booking details: Trip or Place missing.'));
    }

    return this.persist(
      this.apiService.get<IPlaceBooking[]>(`place_bookings/${placeId}/place`),
      (bookings) => {
        bookings.forEach(b => {
          const existing = currentTrip.placeBookings().get(b.id);
          if (existing) existing.update(b);
          else currentTrip.addPlaceBooking(new PlaceBooking(b, this));
        });
      }
    );
  }

  // ── ROUTE BOOKINGS ────────────────────────────────────────────────────────

  addRouteBooking(routeId: string, inclusion?: { accommodation: number; food: number; activities: number }): Observable<RouteBooking> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.routes().has(routeId)) {
      console.error('Cannot add route booking: Trip or Route missing.');
      return throwError(() => new Error(`Route ${routeId} not found`));
    }
    const route = currentTrip.routes().get(routeId);
    const payload: NewRouteBooking = {
      route_id: routeId, trip_id: currentTrip.id,
      departure_at: null, arrival_at: null, final_price: 1,
      accommodation_pct: inclusion?.accommodation ?? null, food_pct: inclusion?.food ?? null, activity_pct: inclusion?.activities ?? null,
      cancel_before: null, pay_by: null, is_tentative: false,
    };

    return this.persist(
      this.apiService.post<IRouteBooking>('route_bookings', payload),
      (saved) => currentTrip.addRouteBooking(new RouteBooking(saved, this)),
      { message: 'Route booking added.' }
    ).pipe(
      map(saved => new RouteBooking(saved, this))
    );
  }

  removeRouteBooking(booking: RouteBooking): Observable<void> {
    const currentTrip = this.trip();
    if (!currentTrip) return throwError(() => new Error('Cannot remove route booking: Trip missing.'));

    const request$ = this.apiService.delete<void>(`route_bookings/${booking.id}`).pipe(
      catchError(err => {
        if (err.status !== 409) return throwError(() => err);
        this.notifierService.notify(
          err.error?.message ?? 'Cannot delete booking — payments are linked to it. Remove them first.',
          true
        );
        return EMPTY;
      })
    );

    return this.persist(
      request$,
      () => currentTrip.removeRouteBooking(booking),
      { message: 'Route booking removed.' }
    );
  }

  updateRouteBooking(id: string, updates: UpdateRouteBooking): Observable<IRouteBooking> {
    const booking = this.trip()?.routeBookings().get(id);
    if (!booking) return throwError(() => new Error(`Route booking ${id} not found`));
    if (!hasChanges(booking, updates)) return EMPTY;
    const shares = {
      accommodation_pct: 'accommodation_pct' in updates ? updates.accommodation_pct! : booking.accommodation_pct(),
      food_pct: 'food_pct' in updates ? updates.food_pct! : booking.food_pct(),
      activity_pct: 'activity_pct' in updates ? updates.activity_pct! : booking.activity_pct(),
    };
    const values = Object.values(shares);
    if (values.some(value => value !== null && (!Number.isFinite(value) || value < 0 || value > 100))) {
      this.notifierService.notify('Route booking inclusion values must be between 0 and 100.', true);
      return EMPTY;
    }
    return this.patchAndPersist<IRouteBooking, UpdateRouteBooking>(
      `route_bookings/${id}`,
      updates,
      () => booking.update(updates),
      { message: 'Route booking updated.' }
    );
  }

  fetchRouteBookingDetails(routeId: string): Observable<IRouteBooking[]> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.routes().has(routeId)) {
      return throwError(() => new Error('Cannot fetch route booking details: Trip or Route missing.'));
    }

    return this.persist(
      this.apiService.get<IRouteBooking[]>(`route_bookings/${routeId}/route`),
      (bookings) => {
        bookings.forEach(b => {
          const existing = currentTrip.routeBookings().get(b.id);
          if (existing) existing.update(b);
          else currentTrip.addRouteBooking(new RouteBooking(b, this));
        });
      }
    );
  }

  // ── MISC ──────────────────────────────────────────────────────────────────

  linkSeasonToPlace(place: Place, season: Season) {
    place.season_id = season.id;
    this.trip()?.addSeason(season);
  }

  // ── PRIVATE HELPERS ───────────────────────────────────────────────────────

  private normalizeCosts<T extends CostFields>(updates: T): T {
    const result = { ...updates };
    if (result.estimated_cost === null) result.estimated_cost = 0;
    if (result.actual_cost === null) result.actual_cost = 0;
    return result;
  }

  private patchAndPersist<T, U>(
    endpoint: string,
    updates: U,
    onSuccess: (data: T) => void,
    options?: { message?: string; undoAction?: () => void; }
  ): Observable<T> {
    return this.persist(this.apiService.patch<T>(endpoint, updates), onSuccess, options);
  }

  private persist<T>(
    request$: Observable<T>,
    onSuccess: (result: T) => void,
    options?: { message?: string; undoAction?: () => void; }
  ): Observable<T> {
    return request$.pipe(
      tap({
        next: (result) => {
          onSuccess(result);
          if (options?.message) {
            this.notifierService.notify(options.message, false, options.undoAction);
          }
        },
        error: (err) => {
          console.error('Persistence failed:', err);
          this.notifierService.notify(
            err.error?.message ?? 'An error occurred. Please try again.',
            true
          );
        }
      })
    );
  }
}
