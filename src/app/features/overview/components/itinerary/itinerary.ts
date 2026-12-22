import { AfterViewInit, Component, computed, DestroyRef, ElementRef, inject, QueryList, signal, ViewChildren } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TripService } from '../../../../services/trip';
import { UiService } from '../../../../services/ui';
import { LucideAngularModule } from 'lucide-angular';
import {DatePicker} from '../../../../components/ui/date-picker/date-picker';
import {ROUTE_COLORS, ROUTE_ICONS} from '../../../../components/map-handler/config/map-styles.config';
import {AuthService} from '../../../../services/auth';
import {take} from 'rxjs';
import {Cost} from '../../../../components/ui2/cost/cost';
import { CostComparison, AggregateCostBreakdown } from '../../../../models/cost';
import { Visit } from '../../../../models/visit';
import { fromEvent } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

interface ItineraryEntry {
  visit: Visit;
  first: boolean;   // first visit of the whole itinerary
  last: boolean;    // last visit of the whole itinerary
  layover: boolean; // nights() === 0
}

interface CountryGroup {
  id: string;
  flag: string;
  name: string;
  dateRange: string;
  nights: number;
  layoverOnly: boolean;
  first: boolean;   // first group of the itinerary (no incoming rail line)
  entries: ItineraryEntry[];
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Sticky country header height (px) + a small gap. Keep in sync with .country-header in the CSS.
const HEADER_OFFSET = 28;

@Component({
  selector: 'app-itinerary',
  standalone: true,
  imports: [CommonModule, LucideAngularModule, DatePicker],
  templateUrl: './itinerary.html',
  styleUrl: './itinerary.css'
})
export class Itinerary implements AfterViewInit {
  public tripService = inject(TripService);
  public uiService = inject(UiService);
  public authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly showTodayButton = signal(false);
  readonly todayButtonPosition = signal<'top' | 'bottom'>('top');
  readonly todayButtonIcon = signal<'arrow-up-to-line' | 'arrow-down-to-line'>('arrow-up-to-line');
  readonly todayButtonLeft = signal(0);
  readonly todayButtonTop = signal<number | null>(null);
  readonly todayButtonBottom = signal<number | null>(null);
  private scrollContainer: HTMLElement | null = null;

  // Row refs stay a flat list in itinerary order, even though rows are now nested in country groups.
  @ViewChildren('visitRow') visitRows!: QueryList<ElementRef>;

  private readonly itinerary = computed(() => this.tripService.plan()?.itinerary() ?? []);

  /** Dates in the list omit the year unless it differs from the year of the trip's first visit. */
  private readonly tripStartYear = computed(() =>
    this.itinerary()[0]?.entryDate()?.getUTCFullYear() ?? null
  );

  /** Consecutive visits in the same country, each rendered under one sticky header. */
  readonly countryGroups = computed<CountryGroup[]>(() => {
    const itinerary = this.itinerary();
    const buckets: { flag: string; name: string; entries: ItineraryEntry[] }[] = [];

    itinerary.forEach((visit, index) => {
      const country = visit.place.country;
      const entry: ItineraryEntry = {
        visit,
        first: index === 0,
        last: index === itinerary.length - 1,
        layover: visit.nights() === 0,
      };
      const current = buckets[buckets.length - 1];
      if (current && current.flag === country.flag) {
        current.entries.push(entry);
      } else {
        buckets.push({ flag: country.flag, name: country.name, entries: [entry] });
      }
    });

    return buckets.map((bucket, index) => {
      const firstVisit = bucket.entries[0].visit;
      const lastVisit = bucket.entries[bucket.entries.length - 1].visit;
      return {
        id: firstVisit.id,
        flag: bucket.flag,
        name: bucket.name,
        dateRange: `${firstVisit.entryDateString()} - ${lastVisit.exitDateString()}`,
        nights: bucket.entries.reduce((sum, entry) => sum + entry.visit.nights(), 0),
        layoverOnly: bucket.entries.every(entry => entry.layover),
        first: index === 0,
        entries: bucket.entries,
      };
    });
  });

  ngAfterViewInit() {
    if (this.visitRows.length > 0) {
      this.restoreScrollPosition();
      this.watchCurrentVisitVisibility();
    } else {
      this.visitRows.changes.pipe(take(1)).subscribe(() => {
        this.restoreScrollPosition();
        this.watchCurrentVisitVisibility();
      });
    }
  }

  private watchCurrentVisitVisibility() {
    this.scrollContainer = this.visitRows.first?.nativeElement.closest('.feature-content') ?? null;
    if (!this.scrollContainer) return;

    fromEvent(this.scrollContainer, 'scroll', { passive: true })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.updateTodayButton();
        this.updateScrollAnchor();
      });
    fromEvent(window, 'resize')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateTodayButton());
    this.updateTodayButton();
  }

  private updateTodayButton() {
    const targetIndex = this.currentVisitIndex();
    const targetRow = targetIndex < 0 ? null : this.visitRows.toArray()[targetIndex]?.nativeElement as HTMLElement | undefined;
    const container = this.scrollContainer;
    if (!targetRow || !container) {
      this.showTodayButton.set(false);
      return;
    }

    const rowBounds = targetRow.getBoundingClientRect();
    const containerBounds = container.getBoundingClientRect();
    // The side panel uses backdrop-filter/transform, which establishes the fixed-positioning
    // containing block. Express button offsets relative to that panel when present.
    const positioningBounds = container.closest('.panel-container')?.getBoundingClientRect();
    const originLeft = positioningBounds?.left ?? 0;
    const originTop = positioningBounds?.top ?? 0;
    const originBottom = positioningBounds?.bottom ?? window.innerHeight;
    this.todayButtonLeft.set(containerBounds.left + containerBounds.width / 2 - originLeft);
    // Rows hidden behind the sticky country header count as scrolled out of view.
    const isAbove = rowBounds.bottom <= containerBounds.top + HEADER_OFFSET;
    const isBelow = rowBounds.top >= containerBounds.bottom;
    this.showTodayButton.set(isAbove || isBelow);
    if (isAbove) {
      this.todayButtonPosition.set('top');
      this.todayButtonIcon.set('arrow-up-to-line');
      // Sit below the sticky country header instead of covering it.
      this.todayButtonTop.set(containerBounds.top - originTop + HEADER_OFFSET + 6);
      this.todayButtonBottom.set(null);
    } else if (isBelow) {
      this.todayButtonPosition.set('bottom');
      this.todayButtonIcon.set('arrow-down-to-line');
      this.todayButtonTop.set(null);
      this.todayButtonBottom.set(originBottom - containerBounds.bottom + 44);
    }
  }

  private updateScrollAnchor() {
    const container = this.scrollContainer;
    if (!container) return;

    const bounds = container.getBoundingClientRect();
    const visibleRows: ElementRef[] = [];
    for (const row of this.visitRows.toArray()) {
      const rowBounds = row.nativeElement.getBoundingClientRect();
      if (rowBounds.top >= bounds.bottom) break;
      if (rowBounds.bottom > bounds.top + HEADER_OFFSET) visibleRows.push(row);
    }
    if (visibleRows.length === 0) return;

    const anchorRow = visibleRows[Math.min(2, visibleRows.length - 1)];
    const rowIndex = this.visitRows.toArray().indexOf(anchorRow);
    const visit = this.tripService.plan()?.itinerary()[rowIndex];
    if (visit && this.uiService.itineraryScrollAnchorVisitId() !== visit.id) {
      this.uiService.itineraryScrollAnchorVisitId.set(visit.id);
    }
  }

  jumpToToday() {
    this.scrollToCurrentVisit();
  }

  private restoreScrollPosition() {
    const scrollAnchorId = this.uiService.itineraryScrollAnchorVisitId();
    if (scrollAnchorId && this.scrollToVisit(scrollAnchorId)) return;
    const lastSelectedId = this.uiService.lastSelectedVisitId();
    if (lastSelectedId && this.scrollToVisit(lastSelectedId)) return;
    this.scrollToCurrentVisit();
  }

  private scrollToVisit(visitId: string): boolean {
    const targetIndex = (this.tripService.plan()?.itinerary() ?? [])
      .findIndex(visit => visit.id === visitId);
    if (targetIndex < 0) return false;

    // Keep the selected visit in context by showing two preceding visits when possible.
    const scrollIndex = Math.max(0, targetIndex - 2);
    const row = this.visitRows.toArray()[scrollIndex];
    if (!row) return false;

    // .visit-row has a scroll-margin-top so the sticky country header doesn't cover it.
    row.nativeElement.scrollIntoView({ behavior: 'auto', block: 'start' });
    return true;
  }

  private readonly categoryIcons: Record<string, string> = {
    accommodation: 'bed',
    food: 'utensils',
    transport: 'car',
    miscellaneous: 'shopping-bag'
  };

  private readonly categoryColors: Record<string, string> = {
    accommodation: '#85C1E9',
    food: '#82E0AA',
    transport: '#BB8FCE',
    miscellaneous: '#F8C471'
  };

  breakdownFor(cost: CostComparison): AggregateCostBreakdown[] {
    // Prefer actual category values once real spend exists, else fall back to estimate.
    const source = cost.actual.total > 0 ? cost.actual : cost.estimated;
    return [
      {icon: this.categoryIcons['accommodation'], iconColor: this.categoryColors['accommodation'], label: 'Accommodation', value: source.accommodation},
      {icon: this.categoryIcons['food'], iconColor: this.categoryColors['food'], label: 'Food', value: source.food},
      {icon: this.categoryIcons['transport'], iconColor: this.categoryColors['transport'], label: 'Transport', value: source.transport},
      {icon: this.categoryIcons['miscellaneous'], iconColor: this.categoryColors['miscellaneous'], label: 'Misc', value: source.miscellaneous},
    ];
  }

  private scrollToCurrentVisit() {
    const itinerary = this.tripService.plan()?.itinerary() ?? [];
    const targetIndex = this.currentVisitIndex();

    if (targetIndex === -1) return; // trip is over or no dates set
    this.uiService.lastSelectedVisitId.set(itinerary[targetIndex].id);
    this.uiService.itineraryScrollAnchorVisitId.set(itinerary[targetIndex].id);

    // Scroll to two visits before for natural padding
    const scrollIndex = Math.max(0, targetIndex - 2);
    const rows = this.visitRows.toArray();
    if (rows[scrollIndex]) {
      rows[scrollIndex].nativeElement.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }

  private currentVisitIndex(): number {
    const itinerary = this.tripService.plan()?.itinerary() ?? [];
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const currentIndex = itinerary.findIndex(visit => {
      const entry = visit.entryDate();
      const exit = visit.exitDate();
      return !!entry && !!exit && today >= entry && today < exit;
    });
    if (currentIndex >= 0) return currentIndex;
    return itinerary.findIndex(visit => {
      const entry = visit.entryDate();
      return !!entry && entry > today;
    });
  }

  getRouteIcon(type: string | undefined | null): string {
    return ROUTE_ICONS[type as keyof typeof ROUTE_ICONS];
  }

  getRouteColor(type: string | undefined | null): string {
    return ROUTE_COLORS[type as keyof typeof ROUTE_COLORS];
  }

  isTour(traverse: ReturnType<Visit['nextTraverse']>): boolean {
    return !!traverse?.activeRentalSources()
      .some(rs => rs.route.type() === traverse.route.type());
  }

  /**
   * Navigates to the details of a specific visit.
   * This will trigger the SidePanel to switch from 'Overview' to 'Place Details'.
   */
  onVisitClick(visit: any): void {
    this.uiService.triggerFlyTo({center: [visit.place.lng, visit.place.lat]});
    this.uiService.selectVisit(visit.id);
    // Note: Since side-panel.html listens to selectedVisit(),
    // it will automatically swap the component for us.
  }

  onRouteClick(event: MouseEvent, route: any, sourceVisitId: string) {
    event.stopPropagation();
    this.uiService.triggerFlyTo({center: [
      (route.source.lng + route.target.lng) / 2,
      (route.source.lat + route.target.lat) / 2
    ]});
    this.uiService.selectRoute(route.id, undefined, sourceVisitId);
  }

  /**
   * Maps transit types to Lucide icon names.
   * Add or modify these based on your data structure.
   */
  getTransportIcon(type: string | undefined): string {
    return ROUTE_ICONS[type as keyof typeof ROUTE_ICONS];
  }

  // Helper to convert Signal/string/null value to Date object for app-date-picker
  toDate(dateValue: string | Date | null | undefined): Date | null {
    if (!dateValue) return null;
    return dateValue instanceof Date ? dateValue : new Date(dateValue);
  }

  toISODate(date: Date): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Handle updating the trip's start date
  onStartDateChange(newDate: Date | null): void {
    const plan = this.tripService.plan();
    if (!plan || !newDate) return;

    this.tripService.updateCurrentPlan({ start_date: this.toISODate(newDate) }).subscribe(
      () => {
        console.log('successs')
      }
    );
  }
}