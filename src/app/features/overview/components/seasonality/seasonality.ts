import { AfterViewInit, Component, DestroyRef, ElementRef, inject, QueryList, signal, ViewChildren } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TripService } from '../../../../services/trip';
import {Season} from '../../../../models/season';
import {COUNTRY_FLAGS} from '../../../../components/map-handler/config/countries.config';
import { SeasonalityService } from '../../../../services/seasonality';
import { UiService } from '../../../../services/ui';
import { LucideAngularModule } from 'lucide-angular';
import { fromEvent, take } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-seasonality',
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './seasonality.html',
  styleUrl: './seasonality.css'
})
export class Seasonality implements AfterViewInit {
  tripService = inject(TripService);
  seasonalityService = inject(SeasonalityService);
  uiService = inject(UiService);
  private readonly destroyRef = inject(DestroyRef);
  private hoverTimeout: any;

  @ViewChildren('seasonRow') seasonRows!: QueryList<ElementRef<HTMLElement>>;

  readonly showTodayButton = signal(false);
  readonly todayButtonPosition = signal<'top' | 'bottom'>('top');
  readonly todayButtonIcon = signal<'arrow-up-to-line' | 'arrow-down-to-line'>('arrow-up-to-line');
  readonly todayButtonLeft = signal(0);
  readonly todayButtonTop = signal<number | null>(null);
  readonly todayButtonBottom = signal<number | null>(null);
  private scrollContainer: HTMLElement | null = null;

  ngAfterViewInit() {
    if (this.seasonRows.length > 0) {
      this.initializeScrollBehavior();
    } else {
      this.seasonRows.changes.pipe(take(1)).subscribe(() => {
        this.initializeScrollBehavior();
      });
    }
  }

  private initializeScrollBehavior() {
    // Let the overview panel's tab-change scroll reset finish before restoring this tab's row.
    requestAnimationFrame(() => {
      this.restoreScrollPosition();
      this.watchCurrentVisitVisibility();
    });
  }

  private restoreScrollPosition() {
    const scrollAnchorId = this.uiService.seasonalityScrollAnchorVisitId();
    if (scrollAnchorId && this.scrollToVisit(scrollAnchorId, 'auto')) return;
    const lastSelectedId = this.uiService.lastSelectedVisitId();
    if (lastSelectedId && this.scrollToVisit(lastSelectedId, 'auto')) return;
    this.scrollToCurrentVisit('smooth');
  }

  private scrollToVisit(visitId: string, behavior: ScrollBehavior): boolean {
    const targetIndex = this.seasonalityService.rows().findIndex(row => row.visitIds.includes(visitId));
    if (targetIndex < 0) return false;

    const scrollIndex = Math.max(0, targetIndex - 2);
    const row = this.seasonRows.toArray()[scrollIndex]?.nativeElement;
    if (!row) return false;

    row.scrollIntoView({ behavior, block: 'start' });
    return true;
  }

  private scrollToCurrentVisit(behavior: ScrollBehavior) {
    const itinerary = this.tripService.plan()?.itinerary() ?? [];
    const targetIndex = this.currentVisitIndex();
    if (targetIndex < 0) return;

    const visit = itinerary[targetIndex];
    this.uiService.lastSelectedVisitId.set(visit.id);
    this.uiService.seasonalityScrollAnchorVisitId.set(visit.id);
    this.scrollToVisit(visit.id, behavior);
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

  private watchCurrentVisitVisibility() {
    this.scrollContainer = this.seasonRows.first?.nativeElement.closest('.feature-content') ?? null;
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

  private updateScrollAnchor() {
    const container = this.scrollContainer;
    if (!container) return;

    const bounds = container.getBoundingClientRect();
    const rows = this.seasonRows.toArray();
    const visibleRowIndexes: number[] = [];
    for (let index = 0; index < rows.length; index++) {
      const rowBounds = rows[index].nativeElement.getBoundingClientRect();
      if (rowBounds.top >= bounds.bottom) break;
      if (rowBounds.bottom > bounds.top) visibleRowIndexes.push(index);
    }
    if (visibleRowIndexes.length === 0) return;

    const anchorIndex = visibleRowIndexes[Math.min(2, visibleRowIndexes.length - 1)];
    const anchorVisitId = this.seasonalityService.rows()[anchorIndex]?.visitIds[0];
    if (anchorVisitId && this.uiService.seasonalityScrollAnchorVisitId() !== anchorVisitId) {
      this.uiService.seasonalityScrollAnchorVisitId.set(anchorVisitId);
    }
  }

  private updateTodayButton() {
    const itinerary = this.tripService.plan()?.itinerary() ?? [];
    const targetIndex = this.currentVisitIndex();
    const targetVisitId = targetIndex < 0 ? null : itinerary[targetIndex].id;
    const seasonRows = this.seasonalityService.rows();
    const seasonRowIndex = targetVisitId
      ? seasonRows.findIndex(row => row.visitIds.includes(targetVisitId))
      : -1;
    const targetRow = seasonRowIndex < 0 ? null : this.seasonRows.toArray()[seasonRowIndex]?.nativeElement;
    const container = this.scrollContainer;
    if (!targetRow || !container) {
      this.showTodayButton.set(false);
      return;
    }

    const rowBounds = targetRow.getBoundingClientRect();
    const containerBounds = container.getBoundingClientRect();
    const panelBounds = container.closest('.panel-container')?.getBoundingClientRect();
    const originLeft = panelBounds?.left ?? 0;
    const originTop = panelBounds?.top ?? 0;
    const originBottom = panelBounds?.bottom ?? window.innerHeight;
    this.todayButtonLeft.set(containerBounds.left + containerBounds.width / 2 - originLeft);

    const isAbove = rowBounds.bottom <= containerBounds.top;
    const isBelow = rowBounds.top >= containerBounds.bottom;
    this.showTodayButton.set(isAbove || isBelow);
    if (isAbove) {
      this.todayButtonPosition.set('top');
      this.todayButtonIcon.set('arrow-up-to-line');
      this.todayButtonTop.set(containerBounds.top - originTop + 26);
      this.todayButtonBottom.set(null);
    } else if (isBelow) {
      this.todayButtonPosition.set('bottom');
      this.todayButtonIcon.set('arrow-down-to-line');
      this.todayButtonTop.set(null);
      this.todayButtonBottom.set(originBottom - containerBounds.bottom + 44);
    }
  }

  jumpToToday() {
    this.scrollToCurrentVisit('smooth');
  }

  readonly monthKeys = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  ensureReasonsLoaded(season: any) {
    if (season.reasonsLoaded) return;
    if (this.hoverTimeout) clearTimeout(this.hoverTimeout);
    // this.hoverTimeout = setTimeout(() => {
    //   this.tripService.loadSeasonReasons(season.id).subscribe();
    // }, 300);
  }

  cancelHover() {
    if (this.hoverTimeout) clearTimeout(this.hoverTimeout);
  }

  getReason(season: Season, monthIndex: number): string {
    // const monthKey = this.monthKeys[monthIndex];
    // const score = Math.round(season[monthKey]() * 10);
    // const reason = season[`${monthKey}_reason`]?.() || 'Loading details...';

    return ''; //`Score ${score}/10: ${reason}`;
  }

  // 2. Heatmap Color Logic (Keep your existing math)
  getColor(score: number, alpha: number): string {
    const r = score <= 0.5 ? 222 : Math.round(248 - (248 - 15) * (score - 0.5) * 2);
    const g = score <= 0.5 ? Math.round(25 + (161 - 25) * score * 2) : Math.round(161 + (166 - 161) * (score - 0.5) * 2);
    const b = score <= 0.5 ? 26 : Math.round(28 - (28 - 40) * (score - 0.5) * 2);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  getBackground(row: any, monthIndex: number): string {
    const monthKey = this.monthKeys[monthIndex];
    const monthScore = row.season[monthKey]();
    const daysInMonth = row.monthDaysMap[monthKey] || 0;

    const baseColor = this.getColor(monthScore, 0.3);
    const activeColor = this.getColor(monthScore, 1);

    if (daysInMonth === 0) return baseColor;

    // Total days in this specific month (handling leap years via the segments)
    const sampleDate = row.segments[0].start;
    const daysInCalendarMonth = new Date(sampleDate.getUTCFullYear(), monthIndex + 1, 0).getUTCDate();

    // If the user spends the whole month there
    if (daysInMonth >= daysInCalendarMonth) return activeColor;

    // Calculate start/end percentages for the gradient
    let startPercent = 0;
    let endPercent = 100;

    // Find the segment that touches this month
    const firstSegment = row.segments.find((s: any) => s.start.getUTCMonth() === monthIndex);
    const lastSegment = [...row.segments].reverse().find((s: any) => s.end.getUTCMonth() === monthIndex);

    if (firstSegment) {
      // e.g., starts on the 10th: (10-1)/31
      startPercent = ((firstSegment.start.getUTCDate() - 1) / daysInCalendarMonth) * 100;
    }
    if (lastSegment) {
      // e.g., ends on the 20th: 20/31
      endPercent = (lastSegment.end.getUTCDate() / daysInCalendarMonth) * 100;
    }

    return `linear-gradient(to right, ${baseColor} ${startPercent}%, ${activeColor} ${startPercent}%, ${activeColor} ${endPercent}%, ${baseColor} ${endPercent}%)`;
  }
}
