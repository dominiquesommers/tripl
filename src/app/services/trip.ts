import {Injectable, inject, signal, effect, computed, untracked, Signal} from '@angular/core';
import {
  Observable, tap, forkJoin, switchMap, catchError, throwError, shareReplay,
  finalize, EMPTY, of, combineLatest, Subject, defaultIfEmpty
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
import {IRoute, NewRoute, Route, RouteType, UpdateRoute} from '../models/route';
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


export type ExpenseOwnerType =
  | 'activity'
  | 'place_note'
  | 'country_note'
  | 'trip_note'
  | 'place_booking'
  | 'route_booking'
  | 'place';

@Injectable({ providedIn: 'root' })
export class TripService {
  router = inject(Router);
  apiService = inject(ApiService);
  authService = inject(AuthService);
  navigationService = inject(NavigationService);
  mockService = inject(MockService);
  routingService = inject(RoutingService);
  notifierService = inject(NotificationService);

  private readonly resetInteractionSubject = new Subject<void>();
  readonly resetInteraction$ = this.resetInteractionSubject.asObservable();

  private triggerReset() {
    this.resetInteractionSubject.next();
  }

  private readonly refreshTripsTrigger = signal<number>(0);
  readonly trips = toSignal(
    combineLatest([
      toObservable(this.authService.user),
      toObservable(this.navigationService.tripId),
      toObservable(this.refreshTripsTrigger)
    ]).pipe(
      switchMap(([user, tripId, _refreshCount]) => {
        if (!user?.uid && !tripId) return of([]);
        return this.loadTrips().pipe(
          map((rawTrips: IUserTrip[]) => {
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
      toObservable(this.trips)
    ]).pipe(
      // tap(() => this.triggerReset()),
      switchMap(([id, tripsSummary]) => {
        if (!id || !tripsSummary) return of(null);
        const tripExists = tripsSummary.some((t: any) => t.id === id);
        if (!tripExists && !environment.useMock) {
          console.warn(`Trip ID ${id} not found in user summary.`);
          this.notifierService.notify("This trip doesn't exist.", true);
          return of(null);
        }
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
  private readonly planRaw$ = toObservable(this.navigationService.planId).pipe(
    switchMap(planId => {
      if (!planId) return of(null);
      if (this.loadingPlanId() === planId) return EMPTY;
      this.loadingPlanId.set(planId);
      const dataSource$: Observable<PlanDataPackage> = !environment.useMock
        ? this.apiService.get<PlanDataPackage>(`plans/${planId}`)
        : this.mockService.fetchPlanMockAggregate(planId);
      return dataSource$.pipe(finalize(() => this.loadingPlanId.set(null)));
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
        const visits    = planData.visits.map(v => new Visit(v, this)); // resolves place from trip via `this`
        const traverses = planData.traverses.map(t => new Traverse(t, this));
        return new Plan(planData.plan, visits, traverses, this);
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
    effect(() => {
      const userId = this.authService.user()?.uid;
      if (!userId) {
        untracked(() => this.resetState());
      }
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

  // ── LOAD ─────────────────────────────────────────────────────────────────

  loadTrips(): Observable<IUserTrip[]> {
    const tripId = this.navigationService.tripId() ?? '';
    const dataSource$: Observable<TripsDataPackage> = !environment.useMock
      ? this.apiService.get<TripsDataPackage>(`trips/${tripId}/meta`)
      : this.mockService.fetchTripsMockAggregate();

    return dataSource$.pipe(
      map(data => {
        return data.trips.map(trip => ({
          id: trip.id.toString(),
          name: trip.name,
          role: trip.role,
          owner_name: trip.owner_name ?? undefined,
          priority: trip.priority,
          plans: data.plans
            .filter((plan: any) => plan.trip_id.toString() === trip.id.toString())
            .map(plan => ({
              id: plan.id.toString(),
              name: plan.name,
              priority: plan.priority,
              trip_id: plan.trip_id.toString()
            }))
            .sort((a, b) => b.priority - a.priority)
        }));
      })
    );
  }

  loadTrip(tripId: string): Observable<Trip> {
    if (this.loadingTripId() === tripId) return EMPTY;
    this.loadingTripId.set(tripId);

    const dataSource$: Observable<TripDataPackage> = !environment.useMock
      ? this.apiService.get<TripDataPackage>(`trips/${tripId}`)
      : this.mockService.fetchTripMockAggregate(tripId);

    return dataSource$.pipe(
      map(data => {
        const members       = (data.members ?? []).map(m => new TripMember(m, this));
        const countries     = data.countries.map(c => new Country(c, this));
        const countryNotes  = data.countryNotes.map(n => new CountryNote(n, this));
        const seasons       = data.seasons.map((s: any) => new Season(s, this));
        const places        = data.places.map(p => new Place({...p, lng: p.lat, lat: p.lng}, this));
        const activities    = data.activities.map(a => new Activity(a, this));
        const placeNotes    = data.placeNotes.map(n => new PlaceNote(n, this));
        const routes        = data.routes.map((r: any) => new Route({...r, target: r.destination}, this));
        const routeNotes    = data.routeNotes.map(n => new RouteNote(n, this));
        const expenses      = (data.expenses ?? []).map(e => new Expense(e, this));
        const placeBookings = (data.placeBookings ?? []).map(b => new PlaceBooking(b, this));
        const routeBookings = (data.routeBookings ?? []).map(b => new RouteBooking(b, this));
        return new Trip(
          data.trip, members, countries, countryNotes, seasons, places, activities,
          placeNotes, routes, routeNotes, expenses, placeBookings, routeBookings, this
        );
      }),
      finalize(() => this.loadingTripId.set(null))
    );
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

  addRoute(sourceId: string, targetId: string, type: RouteType, distance?: number, duration?: number, estimated_cost?: number): Observable<Route> {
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
          distance, duration,
          estimated_cost: estimated_cost ?? 0, nights: 0,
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
      rent_until: null, includes_accommodation: false, cost: 0, booked_days: 0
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
    if (!hasChanges(traverse, updates)) return EMPTY;

    return this.patchAndPersist<ITraverse, UpdateTraverse>(
      `traverses/${id}`,
      updates,
      () => traverse.update(updates)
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
    if (!hasChanges(activity, updates)) return EMPTY;

    return this.patchAndPersist<IActivity, UpdateActivity>(
      `activities/${id}`,
      updates,
      () => activity.update(updates)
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
    if (!hasChanges(placeNote, updates)) return EMPTY;

    return this.patchAndPersist<IPlaceNote, UpdatePlaceNote>(
      `place_notes/${id}`,
      updates,
      () => placeNote.update(updates)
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
    if (!hasChanges(countryNote, updates)) return EMPTY;

    return this.patchAndPersist<ICountryNote, UpdateCountryNote>(
      `country_notes/${id}`,
      updates,
      () => countryNote.update(updates)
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

  addRouteBooking(routeId: string): Observable<RouteBooking> {
    const currentTrip = this.trip();
    if (!currentTrip || !currentTrip.routes().has(routeId)) {
      console.error('Cannot add route booking: Trip or Route missing.');
      return throwError(() => new Error(`Route ${routeId} not found`));
    }
    const route = currentTrip.routes().get(routeId);
    const payload: NewRouteBooking = {
      route_id: routeId, trip_id: currentTrip.id,
      departure_at: null, arrival_at: null, final_price: 1,
      accommodation_pct: 0, food_pct: 0, activity_pct: 0,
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
