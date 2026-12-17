import {
  Component, inject, input, computed, signal,
  ViewChildren, QueryList, ElementRef, HostListener, effect, untracked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { TripService } from '../../../../../services/trip';
import { Route } from '../../../../../models/route';
import { INCLUDED_PCT } from '../../../../../models/cost';
import { RouteBooking, UpdateRouteBooking } from '../../../../../models/route-booking';
import { FoodInclusion, FOOD_PCT } from '../../../../../models/route-booking';
import { Expense, NewExpense, UpdateExpense } from '../../../../../models/expense';
import {EditableBadge} from '../../../../../components/ui/editable-badge/editable-badge';
import {DatePicker} from '../../../../../components/ui/date-picker/date-picker';
import {PopupService} from '../../../../../services/popup';
import {CostPopup} from '../../../../../components/ui/cost-popup/cost-popup';
import {RichTextarea} from '../../../../../components/ui/rich-textarea/rich-textarea';
import { NotificationService } from '../../../../../services/notification';
import { Cost } from '../../../../../components/ui2/cost/cost';
import {OverlayMenu} from '../../../../../components/ui/overlay-menu/overlay-menu';
import {OverlayMenuAction} from '../../../../../models/overlay-menu';
import { ROUTE_PROVIDERS, RouteSearch, RouteMode } from './route-providers';


@Component({
  selector: 'app-route-bookings',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, DatePicker, RichTextarea, Cost, OverlayMenu],
  templateUrl: './route-bookings.html',
  styleUrls: ['./route-bookings.css'],
})
export class RouteBookings {

  tripService = inject(TripService);
  popupSvc    = inject(PopupService);
  notificationService = inject(NotificationService);
  route       = input.required<Route>();

  // ── Bookings sorted by check-in ───────────────────────────
  bookings = computed(() =>
    Array.from(this.tripService.trip()?.routeBookings().values() ?? [])
      .filter(b => b.route_id === this.route().id)
      .sort((a, b) => (a.departure_at() ?? '').localeCompare(b.arrival_at() ?? ''))
  );

  private readonly targetTraverse = computed(() =>
    [...this.route().traverses()]
      .filter(t => t.inItinerary())
      .sort((a, b) => a.entryDate()!.getTime() - b.entryDate()!.getTime())
      .find(t => !t.hasBookings())
  );

  private readonly searchMode = computed((): RouteMode | null => {
    const type = this.route().type()!;
    const t = this.targetTraverse();
    const activeRentUntil = t?.activeRentalSources().find(item => item.route.type() === type)?.rentUntilVisit() ?? null;
    if (type === 'flying') return 'flight';
    if (activeRentUntil && type === 'driving') return 'rental';
    if (t && !activeRentUntil && ['bus', 'taxi', 'train', 'boat'].includes(type)) return 'ground';
    return null; // walking, cycling/scooter, etc.: no providers
  });

  private readonly routeSearch = computed((): RouteSearch => {
    const t = this.targetTraverse();
    const r = this.route();
    const activeRentUntil = t?.activeRentalSources().find(item => item.route.type() === r.type())?.rentUntilVisit() ?? null
    const rentUntilDate = activeRentUntil?.entryDate();
    return {
      from: `${r.source.name()}, ${r.source.country.name}`,
      fromCoordinates: [r.source.lat, r.source.lng],
      to: `${r.target.name()}, ${r.target.country.name}`,
      date: t ? this.toISODate(t.entryDate()!) : null,
      routeType: r.type(),
      rentTo: activeRentUntil ? `${activeRentUntil.place.name()}, ${activeRentUntil.place.country.name}` : null,
      rentToCoordinates: activeRentUntil ? [activeRentUntil.place.lat, activeRentUntil.place.lng] : null,
      rentUntilDate: rentUntilDate ? this.toISODate(rentUntilDate) : null,
      adults: 2,
    };
  });

  readonly findTicketsTooltip = computed(() => {
    const s = this.routeSearch();
    return s.date ? `Find tickets (${this.formatDate(s.date)})` : 'Find tickets';
  });

  readonly findTicketsActions = computed((): OverlayMenuAction[] => {
    const mode = this.searchMode();
    const search = this.routeSearch();
    const actions: OverlayMenuAction[] = [];
    if (!mode) return actions;

    for (const p of ROUTE_PROVIDERS) {
      if (!p.modes.includes(mode)) continue;
      const href = p.url(search);
      if (!href) continue;

      actions.push({
        icon: 'external-link',
        label: p.label,
        action: () => { window.open(href, '_blank', 'noopener,noreferrer'); },
        className: p.id,
      });
    }
    return actions;
  });

  // ── Expanded state ────────────────────────────────────────
  expandedId = signal<string | null>(null);

  toggleExpanded(id: string) {
    this.expandedId.update(cur => cur === id ? null : id);
  }

  constructor() {
    effect(() => {
      const route = this.route();
      const bookings = this.bookings();
      const needsFetching = bookings.length > 0 && bookings.some(b => !b.detailsFetched());
      if (needsFetching) {
        untracked(() => {
          this.tripService.fetchRouteBookingDetails(route.id).subscribe();
        });
      }
    });
  }

  // ── Add booking immediately ───────────────────────────────
  addBooking() {
    const targetTraverse = this.targetTraverse();
    const tourStart = targetTraverse?.rent_until() ? targetTraverse : null;
    const inclusion = tourStart ? {
      accommodation: tourStart.includesAccommodation() ? INCLUDED_PCT : 0,
      food: tourStart.includesFood() ? INCLUDED_PCT : 0,
      activities: tourStart.includesActivities() ? INCLUDED_PCT : 0,
    } : undefined;
    this.tripService.addRouteBooking(this.route().id, inclusion).subscribe(b => {
      if (!b) return;
      this.expandedId.set(b.id);

      if (targetTraverse) {
        this.updateBooking(b, {
          departure_at: this.toISODateTimeAtMidnight(targetTraverse.entryDate()!),
          arrival_at: this.toISODateTimeAtMidnight(targetTraverse.exitDate()!),
          final_price: 0
        });
      }
    });
  }

  private toISODateTimeAtMidnight(d: Date): string {
    const midnight = new Date(d);
    midnight.setUTCHours(0, 0, 0, 0);
    return midnight.toISOString();
  }

  // ── Update booking ────────────────────────────────────────
  updateBooking(booking: RouteBooking, updates: UpdateRouteBooking) {
    if (updates.final_price === null) {
      this.notificationService.confirmModal(
        {
          title: 'Remove booking',
          message: 'Remove this booking? Any linked payments will also be removed.',
          confirmLabel: 'Remove',
          isDanger: true
        },
        () => {
          this.tripService.removeRouteBooking(booking).subscribe();
        }
      );
    } else {
      this.tripService.updateRouteBooking(booking.id, updates).subscribe();
    }
  }

  deleteBooking(booking: RouteBooking) {
    this.notificationService.confirmModal(
      {
        title: 'Remove booking',
        message: 'Remove this booking? Any linked payments will also be removed.',
        confirmLabel: 'Remove',
        isDanger: true
      },
      () => {
        this.tripService.removeRouteBooking(booking).subscribe();
      }
    );
  }

  // ── Category inclusions ────────────────────────────────────────
  private bookingIsTour(booking: RouteBooking): boolean {
    const departure = booking.departure_at()?.slice(0, 10);
    const arrival = booking.arrival_at()?.slice(0, 10);
    if (!departure || !arrival) return false;
    return this.route().traverses().some(traverse => {
      if (!traverse.rent_until()) return false;
      const start = traverse.entryDate()?.toISOString().slice(0, 10);
      const end = traverse.rentUntilVisit()?.entryDate()?.toISOString().slice(0, 10);
      return !!start && !!end && departure <= end && arrival >= start;
    });
  }

  showAccommodationToggle(booking: RouteBooking): boolean {
    if (this.bookingIsTour(booking)) return true;
    const departure = booking.departure_at()?.slice(0, 10);
    const arrival = booking.arrival_at()?.slice(0, 10);
    if (!departure || !arrival) return false;
    return this.route().traverses().some(traverse => {
      if (traverse.rent_until() || !traverse.is_overnight()) return false;
      const start = traverse.entryDate()?.toISOString().slice(0, 10);
      const end = traverse.exitDate()?.toISOString().slice(0, 10);
      return !!start && !!end && departure <= end && arrival >= start;
    });
  }

  toggleInclusion(booking: RouteBooking, field: 'accommodation_pct' | 'food_pct' | 'activity_pct') {
    const current = booking[field]();
    this.updateBooking(booking, { [field]: (current ?? 0) > 0 ? 0 : INCLUDED_PCT });
  }

  // foodOptions: { value: FoodInclusion; label: string }[] = [
  //   { value: 'breakfast',  label: 'Breakfast'  },
  //   { value: 'half-board', label: 'Half board' },
  //   { value: 'full-board', label: 'Full board' },
  // ];

  // setFoodInclusion(booking: RouteBooking, value: FoodInclusion) {
  //   this.updateBooking(booking, { food_pct: FOOD_PCT[value] });
  // }

  // ── Booking expenses ──────────────────────────────────────
  bookingExpenses(booking: RouteBooking): Expense[] {
    return Array.from(this.tripService.trip()?.expenses().values() ?? [])
      .filter(e => e.route_booking_id === booking.id)
      .sort((a, b) => a.date().localeCompare(b.date()));
  }

  bookingPaidAmount(booking: RouteBooking): number {
    return this.bookingExpenses(booking).reduce((sum, e) => sum + e.amount(), 0);
  }

  bookingIsPaid(booking: RouteBooking): boolean {
    const price = booking.final_price();
    if (!price) return false;
    return this.bookingPaidAmount(booking) >= price;
  }

  toggleCancelBefore(booking: RouteBooking) {
    if (booking.cancel_before()) {
      this.updateBooking(booking, { cancel_before: null });
    } else {
      this.updateBooking(booking, { cancel_before: this.toISODate(new Date()) });
    }
  }

  togglePayBy(booking: RouteBooking) {
    if (booking.pay_by()) {
      this.updateBooking(booking, { pay_by: null });
    } else {
      this.updateBooking(booking, { pay_by: this.toISODate(new Date()) });
    }
  }

  addExpense(booking: RouteBooking, expense: NewExpense) {
    console.log('Adding expense for booking', booking.id, expense);
    this.tripService.addExpense({
      ...expense,
      route_booking_id: booking.id,
      trip_id: booking.trip_id,
      category: 'transport',
    }).subscribe();
  }

  updateExpense(expense: UpdateExpense & { id: string }) {
    this.tripService.updateExpense(expense.id, expense).subscribe();
  }

  deleteExpense(id: string) {
    const expense = this.tripService.trip()?.expenses().get(id);
    if (expense) this.tripService.removeExpense(expense).subscribe();
  }

  firstUrl(booking: RouteBooking): string | null {
    const details = booking.details();
    if (!details) return null;
    // Match url(href, label) pattern first
    const patternMatch = details.match(/url\(([^,)]+)/);
    if (patternMatch) return patternMatch[1].trim();
    // Fall back to bare URLs
    const urlMatch = details.match(/https?:\/\/[^\s)]+/);
    return urlMatch ? urlMatch[0] : null;
  }

  openUrl(booking: RouteBooking, event: MouseEvent) {
    event.stopPropagation();
    const url = this.firstUrl(booking);
    if (url) window.open(url, '_blank');
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const insidePopup = !!(event.target as HTMLElement).closest('[data-popup]');
    if (!insidePopup && this.popupSvc.isOpen()) this.popupSvc.close();
  }

  // ── Date helpers ──────────────────────────────────────────
  toDate(iso: string | null): Date | null {
    if (!iso) return null;
    return new Date(iso + 'T00:00:00Z');
  }

  toDatetime(iso: string | null): Date | null {
    if (!iso) return null;
    return new Date(iso);
  }

  toISODate(date: Date): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  toISODatetime(date: Date): string {
    return date.toISOString();
  }

  formatDate(dateString: string | null): string {
    if (!dateString) return '';
    const date = new Date(dateString + 'T00:00:00Z');
    const day = date.toLocaleDateString('en-EN', { weekday: 'short', timeZone: 'UTC' });
    const dd  = String(date.getUTCDate()).padStart(2, '0');
    const mm  = String(date.getUTCMonth() + 1).padStart(2, '0');
    const yy  = String(date.getUTCFullYear()).slice(2);
    const result = `${day} ${dd}-${mm}-'${yy}`;
    return result;
  }
}
