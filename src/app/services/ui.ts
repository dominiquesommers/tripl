import {Injectable, inject, signal, WritableSignal, computed, effect, untracked} from '@angular/core';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import {takeUntilDestroyed, toSignal, toObservable} from '@angular/core/rxjs-interop';
import {map, Subject, pairwise, filter} from 'rxjs';
import {TripService} from './trip';
import {Visit} from '../models/visit';
import {Place} from '../models/place';
import {Route} from '../models/route';
import {ActivatedRoute, Params, Router} from '@angular/router';
import {LngLatLike} from 'mapbox-gl';
import {AuthService} from './auth';
import { NavigationService } from './navigation';

export interface FlyToRequest {
  center: [number, number];
  zoom?: number;
  pitch?: number;
}

export type DrawingState = {
  active: boolean;
  sourceVisit: Visit | null;
  targetVisit?: Visit | null;
  preselectedRoute?: Route;
};

@Injectable({ providedIn: 'root' })
export class UiService {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private breakpointObserver = inject(BreakpointObserver);
  private tripService = inject(TripService);
  private authService = inject(AuthService);
  private navigationService = inject(NavigationService);

  // --- Layout State ---
  readonly isSidebarOpen: WritableSignal<boolean> = signal(true);
  readonly isLoading: WritableSignal<boolean> = signal(false);
  readonly isSearchExpanded: WritableSignal<boolean> = signal(false);
  readonly isCustomSearchActive: WritableSignal<boolean> = signal(false);
  readonly currentSheetHeight: WritableSignal<number> = signal(0);
  readonly currentSheetProgress: WritableSignal<number> = signal(0);

  // --- Interaction State ---
  selectedVisitId = signal<string | null>(null);
  /** Remembers the last focused visit for seasonality and visit-context restoration. */
  readonly lastSelectedVisitId = signal<string | null>(null);
  /** Visit used to restore the itinerary viewport independently of the selected visit. */
  readonly itineraryScrollAnchorVisitId = signal<string | null>(null);
  /** Visit used to restore the seasonality viewport independently of the selected visit. */
  readonly seasonalityScrollAnchorVisitId = signal<string | null>(null);
  selectedRouteId = signal<string | null>(null);
  selectedVisit = computed(() => {
    const id = this.selectedVisitId();
    if (!id) return null;
    return this.tripService.plan()?.visits().get(id) ?? null;
  });
  selectedRoute = computed(() => {
    const id = this.selectedRouteId();
    if (!id) return null;
    return this.tripService.trip()?.routes().get(id) ?? null;
  });

  readonly requestedTab = signal<string | null>(null);
  readonly lastOverviewTab = signal('itinerary');
  readonly lastPlaceTab = signal('bookings');
  readonly lastRouteTab = signal('bookings');
  readonly activeTab = computed(() => {
    const vId = this.selectedVisitId();
    const rId = this.selectedRouteId();
    const fallback = this.defaultTabFor(vId, rId);
    const tab = this.requestedTab() ?? fallback;

    if (this.authService.isPublicMode() && this.PRIVILEGED_TABS.has(tab)) {
      return fallback;
    }
    return tab;
  });

  readonly hoveredPlace = signal<Place | null>(null);
  readonly hoveredVisit = signal<Visit | null>(null)
  readonly hoveredRoute = signal<Route | null>(null);
  readonly drawingState = signal<DrawingState>({ active: false, sourceVisit: null });

  readonly isTouchDevice = signal(
    typeof window !== 'undefined'
      ? window.matchMedia('(hover: none) and (pointer: coarse)').matches
      : false,
  );

  readonly isMobile = toSignal(
    this.breakpointObserver
      .observe([Breakpoints.Handset])
      .pipe(map(result => result.matches)),
    { initialValue: false }
  );
  readonly sidePanelWidth = computed(() => (this.isMobile() || !this.tripService.plan() || !this.isSidebarOpen()) ? 0 : 445);
  sheetState = signal<'peek' | 'half' | 'full'>('half');
  readonly currentSheetBottom: WritableSignal<number> = signal(0);
  readonly currentSheetInset: WritableSignal<number> = signal(12);
  readonly isSheetDragging: WritableSignal<boolean> = signal(false);

  private flyToSubject = new Subject<FlyToRequest>();
  flyToRequested$ = this.flyToSubject.asObservable();

  private readonly PRIVILEGED_TABS = new Set(['bookings', 'cost']);

  constructor() {
    toObservable(this.navigationService.tripId).pipe(
      pairwise(),
      filter(([prev, curr]) => prev !== null && prev !== curr),
      takeUntilDestroyed()
    ).subscribe(() => this.resetInteractionState());

    toObservable(this.navigationService.planId).pipe(
      pairwise(),
      filter(([prev, curr]) => prev !== null && prev !== curr),
      takeUntilDestroyed()
    ).subscribe(() => this.resetInteractionState());

    this.route.queryParams.subscribe(params => {
      const vId = params['visitId'] ?? null;
      const rId = params['routeId'] ?? null;
      const tab = params['tab'] ?? null;
      if (this.selectedVisitId() !== vId) this.selectedVisitId.set(vId);
      if (vId) {
        this.lastSelectedVisitId.set(vId);
        this.itineraryScrollAnchorVisitId.set(vId);
        this.seasonalityScrollAnchorVisitId.set(vId);
      }
      if (this.selectedRouteId() !== rId) this.selectedRouteId.set(rId);
      if (rId) {
        const sourceVisitId = this.tripService.plan()?.itineraryTraverses()
          .filter(traverse => traverse.route_id === rId)
          .sort((a, b) => {
            const aDate = a.source.entryDate()?.getTime() ?? Number.POSITIVE_INFINITY;
            const bDate = b.source.entryDate()?.getTime() ?? Number.POSITIVE_INFINITY;
            return aDate - bDate || a.source_visit_id.localeCompare(b.source_visit_id);
          })[0]?.source_visit_id;
        if (sourceVisitId) {
          this.lastSelectedVisitId.set(sourceVisitId);
          this.itineraryScrollAnchorVisitId.set(sourceVisitId);
          this.seasonalityScrollAnchorVisitId.set(sourceVisitId);
        }
      }
      // Only treat a query-param change as a new preference when it did not come
      // from a tab already selected by the UI/service itself.
      if (tab && this.requestedTab() !== tab) this.rememberTabForContext(tab, vId, rId);
      if (this.requestedTab() !== tab) this.requestedTab.set(tab);
    });

    effect(() => {
      const queryParams = {
        tab: this.requestedTab(),
        visitId: this.selectedVisitId() ?? null,
        routeId: this.selectedRouteId() ?? null,
      };
      untracked(() => {
        this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
      });
    });

    effect(() => {
      const mobile = this.isMobile();
      if (mobile) {
        this.isSidebarOpen.set(false);
      } else {
        this.isSidebarOpen.set(true);
      }
    });

    effect(() => {
      const vId = this.selectedVisitId();
      const rId = this.selectedRouteId();
      const requested = this.requestedTab();
      const fallback = this.defaultTabFor(vId, rId);

      const queryParams = {
        tab: (requested && requested !== fallback) ? requested : null,
        visitId: vId ?? null,
        routeId: rId ?? null,
      };

      untracked(() => {
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams,
          queryParamsHandling: 'merge',
          replaceUrl: true
        });
      });
    });
  }

  private defaultTabFor(vId: string | null, rId: string | null): string {
    if (vId) return 'activities';
    if (rId) return 'notes';
    return 'itinerary';
  }

  private sanitizeTab(tab: string): string {
    return (this.authService.isPublicMode() && this.PRIVILEGED_TABS.has(tab)) ? 'itinerary' : tab;
  }

  requestTab(tab: string) {
    this.requestedTab.set(tab);
    this.rememberTabForContext(tab, this.selectedVisitId(), this.selectedRouteId());
  }

  private rememberTabForContext(tab: string, visitId: string | null, routeId: string | null) {
    if (visitId && ['bookings', 'activities', 'notes', 'country'].includes(tab)) {
      this.lastPlaceTab.set(tab);
    } else if (routeId && ['bookings', 'notes', 'country'].includes(tab)) {
      this.lastRouteTab.set(tab);
    } else if (!visitId && !routeId && ['itinerary', 'seasonality', 'cost', 'warnings'].includes(tab)) {
      this.lastOverviewTab.set(tab);
    }
  }

  selectVisit(id: string | null) {
    if (!id) return this.clearSelection();
    this.selectedRouteId.set(null);
    this.selectedVisitId.set(id);
    this.lastSelectedVisitId.set(id);
    this.itineraryScrollAnchorVisitId.set(id);
    this.seasonalityScrollAnchorVisitId.set(id);
    this.requestedTab.set(this.lastPlaceTab());
  }

  selectRoute(id: string | null, coords?: LngLatLike, sourceVisitId?: string) {
    if (!id) return this.clearSelection();
    this.selectedVisitId.set(null);
    this.selectedRouteId.set(id);
    const selectedRoute = this.selectedRoute();
    const itinerarySourceVisitId = sourceVisitId ?? this.tripService.plan()?.itineraryTraverses()
      .filter(traverse => traverse.route_id === id)
      .sort((a, b) => {
        const aDate = a.source.entryDate()?.getTime() ?? Number.POSITIVE_INFINITY;
        const bDate = b.source.entryDate()?.getTime() ?? Number.POSITIVE_INFINITY;
        return aDate - bDate || a.source_visit_id.localeCompare(b.source_visit_id);
      })[0]?.source_visit_id;
    if (itinerarySourceVisitId) {
      this.lastSelectedVisitId.set(itinerarySourceVisitId);
      this.itineraryScrollAnchorVisitId.set(itinerarySourceVisitId);
      this.seasonalityScrollAnchorVisitId.set(itinerarySourceVisitId);
    }
    if (selectedRoute) {
      selectedRoute.popupCoords = coords ?? selectedRoute.middlePoint();
    } else {
      console.warn('not fast enough')
    }
    const defaultRouteTab = this.authService.isPublicMode() ? 'notes' : 'bookings';
    const rememberedRouteTab = this.lastRouteTab();
    const routeTab = rememberedRouteTab === 'country' && selectedRoute?.isCrossCountry()
      ? defaultRouteTab
      : rememberedRouteTab;
    this.requestedTab.set(routeTab);
  }

  /** Selects the latest visit that has started, or the first one if none has. */
  selectCountry(countryId: string): boolean {
    const visits = this.tripService.plan()?.itinerary()
      .filter(v => v.place.country.id === countryId && v.entryDate()) ?? [];
    const now = Date.now();
    const visit = visits.filter(v => v.entryDate()!.getTime() <= now).at(-1) ?? visits[0];
    if (!visit) return false;

    this.triggerFlyTo({ center: [visit.place.lng, visit.place.lat] });
    this.selectVisit(visit.id);
    return true;
  }

  clearSelection(event?: Event) {
    if (event) event.stopPropagation();
    this.selectedVisitId.set(null);
    this.selectedRouteId.set(null);
    this.requestedTab.set(this.lastOverviewTab());
  }

  triggerFlyTo(data: FlyToRequest) {
    this.flyToSubject.next(data);
  }

  toggleSidebar() {
    const newState = !this.isSidebarOpen();
    this.isSidebarOpen.set(newState);
    if (newState && this.isMobile()) {
      this.isSearchExpanded.set(false);
    }
  }

  toggleSearch() {
    this.isSearchExpanded.update(v => !v);
  }

  toggleCustomSearchActive() {
    this.isCustomSearchActive.update(v => !v);
  }

  closeSearch() {
    this.isSearchExpanded.set(false);
    this.isCustomSearchActive.set(false);
  }

  setLoading(state: boolean) {
    this.isLoading.set(state);
  }

  resetInteractionState() {
    this.selectedVisitId.set(null);
    this.lastSelectedVisitId.set(null);
    this.itineraryScrollAnchorVisitId.set(null);
    this.seasonalityScrollAnchorVisitId.set(null);
    this.hoveredPlace.set(null);
    this.selectedRouteId.set(null);
    this.hoveredRoute.set(null);
    this.drawingState.set({ active: false, sourceVisit: null });
    this.lastOverviewTab.set('itinerary');
    this.lastPlaceTab.set(this.authService.isPublicMode() ? 'activities' : 'bookings');
    this.lastRouteTab.set(this.authService.isPublicMode() ? 'notes' : 'bookings');
    this.requestedTab.set('itinerary');
    // this.selectedVisitId.set(null);
    // this.hoveredPlace.set(null);
    // this.selectedRouteId.set(null);
    // this.hoveredRoute.set(null);
    // this.drawingState.set({ active: false, sourceVisit: null });
  }
}
