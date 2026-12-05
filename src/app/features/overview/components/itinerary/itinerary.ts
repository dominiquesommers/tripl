import { AfterViewInit, Component, DestroyRef, ElementRef, inject, QueryList, signal, ViewChildren } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TripService } from '../../../../services/trip';
import { UiService } from '../../../../services/ui';
import { LucideAngularModule } from 'lucide-angular';
import {DatePicker} from '../../../../components/ui/date-picker/date-picker';
import {ROUTE_COLORS, ROUTE_ICONS} from '../../../../components/map-handler/config/map-styles.config';
import {AuthService} from '../../../../services/auth';
import {take} from 'rxjs';
import {Cost, AggregateCostBreakdown} from '../../../../components/ui2/cost/cost';
import { CostComparison } from '../../../../models/cost';
import { Visit } from '../../../../models/visit';
import { fromEvent } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';


@Component({
  selector: 'app-itinerary',
  standalone: true,
  imports: [CommonModule, LucideAngularModule, DatePicker, Cost],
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

  @ViewChildren('visitRow') visitRows!: QueryList<ElementRef>;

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
    const isAbove = rowBounds.bottom <= containerBounds.top;
    const isBelow = rowBounds.top >= containerBounds.bottom;
    this.showTodayButton.set(isAbove || isBelow);
    if (isAbove) {
      this.todayButtonPosition.set('top');
      this.todayButtonIcon.set('arrow-up-to-line');
      this.todayButtonTop.set(containerBounds.top - originTop + 8);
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
      if (rowBounds.bottom > bounds.top) visibleRows.push(row);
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
