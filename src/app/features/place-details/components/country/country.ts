import {Component, inject, input, computed, signal, untracked, effect,
  viewChildren, ElementRef, Injector, afterNextRender} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import {TripService} from '../../../../services/trip';
import {CountryNote, ICountryNote, UpdateCountryNote} from '../../../../models/country-note';
import {Country as CountryModel} from '../../../../models/country';
import {AuthService} from '../../../../services/auth';
import {RichTextarea} from '../../../../components/ui/rich-textarea/rich-textarea';
import { CostBreakdown, AggregateCostBreakdown, CostPanelRow, costPanelRows } from '../../../../models/cost';
import {NewExpense, UpdateExpense} from '../../../../models/expense';
import { NotificationService } from '../../../../services/notification';
import { Cost } from '../../../../components/ui2/cost/cost';
import {OverlayMenu} from '../../../../components/ui/overlay-menu/overlay-menu';
import {OverlayMenuAction} from '../../../../models/overlay-menu';
import { CostColumnGroup } from '../../../../components/ui2/cost/cost-column-group';


@Component({
  selector: 'app-country',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, RichTextarea, Cost, OverlayMenu, CostColumnGroup],
  templateUrl: './country.html',
  styleUrl: './country.css'
})
export class Country {
  country = input.required<CountryModel>();
  tripService = inject(TripService);
  authService = inject(AuthService);
  notificationService = inject(NotificationService);

  private injector = inject(Injector);
  private cards = viewChildren<ElementRef<HTMLElement>>('card');
  private scrollToId: string | null = null;

  // Track which note description has focus for the URL parser
  isAdding = signal(false);

  // ── Category config ───────────────────────────────────────

  dailyCategories = [
    { id: 'accommodation', label: 'Accommodation', icon: 'hotel',        step: 10 },
    { id: 'food',          label: 'Food & Drink',  icon: 'utensils',     step: 5  },
    { id: 'miscellaneous', label: 'Miscellaneous', icon: 'shopping-bag', step: 5  },
  ];

  oneTimeCategories = [
    { id: 'activities', label: 'Activities', icon: 'heart',           step: 10 },
    { id: 'notes',      label: 'Notes',      icon: 'notebook-pen',    step: 10 },
    { id: 'transport',  label: 'Transport',  icon: 'mouse-pointer-2', step: 10 },
  ];

  notes = computed<CountryNote[]>(() => {
    const order = (note: CountryNote) => {
      if (!this.authService.canEdit()) return 0;
      if (note.status() === 'excluded') return 3;
      if (note.status() === 'skipped') return 2;
      if (note.isDone()) return 1;
      return 0;
    };

    return [...this.country().notes()].sort((a, b) =>
      order(a) - order(b) || a.id.localeCompare(b.id)
    );
  });

  displayed = signal<CountryNote[]>([]);
  

  constructor() {
    effect(() => {
      const country = this.country();
      const notes = country.notes();
      const needsFetching = notes.length > 0 && notes.some(a => !a.descriptionFetched());
      if (needsFetching) {
        untracked(() => {
          this.tripService.fetchCountryNoteDescriptions(country.id).subscribe();
        });
      }
    });

    effect(() => {
      const next = this.notes();
      untracked(() => {
        const before = this.measure();   // DOM still has the old order
        this.displayed.set(next);
        afterNextRender(() => this.playMove(before), { injector: this.injector });
      });
    });
  }

  readonly noteMenuActions: OverlayMenuAction<CountryNote>[] = [
    {
      icon: (note) => (note.status() === 'excluded' ? 'eye' : 'eye-off'),
      label: (note) =>
        note.status() === 'excluded' ? 'Include in trip planning' : 'Exclude from trip planning',
      action: (note) => this.toggleExcluded(note),
      hidden: (note) => note.status() === 'skipped',
    },
    {
      icon: (note) => (note.status() === 'skipped' ? 'check' : 'skip-forward'),
      label: (note) => (note.status() === 'skipped' ? 'Mark as planned' : 'Mark as skipped'),
      action: (note) => this.toggleSkipped(note),
      hidden: (note) => note.status() === 'excluded',
    },
    {
      icon: 'trash-2',
      label: 'Delete note',
      action: (note) => this.deleteNote(note),
      className: 'delete-option',
    },
  ];

  getCategoryColor(id: string): string {
    switch (id) {
      case 'accommodation': return '#5dade2';
      case 'food':          return '#58d68d';
      case 'miscellaneous': return '#f39c12';
      case 'activities':    return '#a78bfa';
      case 'notes':         return '#f87171';
      default:              return '#8e8e93';
    }
  }

  getCategoryIcon(id: string): string {
    switch (id) {
      case 'accommodation': return 'hotel';
      case 'food':          return 'utensils';
      case 'miscellaneous': return 'shopping-bag';
      case 'activities':    return 'heart';
      case 'notes':         return 'notebook-pen';
      default:              return 'help-circle';
    }
  }

  private readonly panel = computed(() => {
    const c = this.country();
    return new Map<string, CostPanelRow>(costPanelRows(c.cost(), c.nights()).map(r => [r.section, r]));
  });

  // daily budgets stay the editable country defaults; one-time budgets are sums of rows
  estimatedCostMap = computed<Record<string, number>>(() => {
    const c = this.country();
    const once = (id: string) => this.panel().get(id)?.budget ?? 0;
    return {
      accommodation: c.accommodation_cost() ?? 0,
      food: c.food_cost() ?? 0,
      miscellaneous: c.miscellaneous_cost() ?? 0,
      activities: once('activities'),
      notes: once('notes'),
      transport: once('transport'),
    };
  });

  // headline = projection; daily rows show the exact per-night average
  actualCostMap = computed<Record<string, number | null>>(() =>
    Object.fromEntries([...this.panel()].map(([id, r]) => [id, r.perNight?.value ?? r.value])));

  actualRatioMap = computed<Record<string, number | null>>(() =>
    Object.fromEntries([...this.panel()].map(([id, r]) => [id, r.ratio ?? 1])));

  breakdownMap = computed<Record<string, AggregateCostBreakdown[]>>(() =>
    Object.fromEntries([...this.panel()].map(([id, r]) => [id, r.breakdown])));

  totalLabel(id: string): string | null {
    return this.panel().get(id)?.cadence === 'daily' ? `Total (${this.country().nights()}\u00A0nights)` : null;
  }

  private readonly hints: Record<string, string> = {
    activities: 'sum of activities', notes: 'sum of notes', transport: 'sum of routes',
  };
  hint(id: string): string | null { return this.hints[id] ?? null; }

  updateEstimatedCost(id: string, newValue: number | null) {
    if (newValue === null) newValue = 0;
    if (['accommodation', 'food', 'miscellaneous'].includes(id)) {
      this.tripService.updateCountry(this.country().id, {
        [`${id}_cost`]: newValue
      }).subscribe();
    }
  }

  onAddNote(text: string) {
    const trimmedText = text.trim();

    if (trimmedText) {
      this.tripService.addCountryNote(this.country().id, trimmedText).subscribe((newNote) => {
        if (newNote) {
          // We reset the 'adding' state so the ghost UI returns to the "Add Note" button
          this.isAdding.set(false);
        }
      });
    } else {
      // If they clicked away or hit enter with nothing, just close it
      this.isAdding.set(false);
    }
  }

  updateNote(note: CountryNote, changes: UpdateCountryNote, checkExpenses: boolean = true) {
    if ('status' in changes || 'actual_cost' in changes) this.scrollToId = note.id;
    if (checkExpenses && 'actual_cost' in changes && changes.actual_cost === null) {
      this.removeActual(note);
      return;
    }

    this.tripService.updateCountryNote(note.id, changes).subscribe({
      next: () => console.log('Updated country note successfully.'),
      error: (err) => console.error('Failed to update note...', err)
    });
  }

  toggleExcluded(note: CountryNote) {
    if (note.status() !== 'excluded') {
      const hasCost = note.actual_cost() !== null || note.expenses().length > 0;
      if (hasCost) {
        alert('This note has recorded costs — mark it skipped instead, or delete its expenses first.');
        return;
      }
    }
    this.updateNote(note, { status: note.status() === 'excluded' ? 'planned' : 'excluded' });
  }

  toggleSkipped(note: CountryNote) {
    this.updateNote(note, { status: note.status() === 'skipped' ? 'planned' : 'skipped' });
  }

  deleteNote(note: CountryNote) {
    this.notificationService.confirmModal(
      {
        title: 'Remove note',
        message: 'Are you sure you want to delete this note?',
        confirmLabel: 'Remove',
        isDanger: true
      },
      () => {
        this.tripService.removeCountryNote(note).subscribe({
          next: () => console.log('Removed country note successfully.'),
          error: (err) => console.error('Failed to remove note...', err)
        });
      }
    );
  }

  removeActual(note: CountryNote) {
    const expenses = note.expenses();
    const hasExpenses = expenses.length > 0;
    if (!hasExpenses) {
      this.updateNote(note, { actual_cost: null }, false);
      return;
    }

    const total = expenses.reduce((s, e) => s + e.amount(), 0);

    const message = hasExpenses
      ? `This will also remove ${expenses.length} payment(s) totalling €${total}. Are you sure?`
      : `Remove actual cost for this country note?`;

    this.notificationService.confirmModal(
      {
        title: 'Remove actual cost',
        message: message,
        confirmLabel: 'Remove',
        isDanger: true
      },
      () => {
        expenses.forEach(e => this.deleteExpense(e.id));
        this.updateNote(note, { actual_cost: null }, false);
      }
    );
  }

  addExpense(note: CountryNote, expense: NewExpense) {
    this.scrollToId = note.id;
    this.tripService.addExpense({
      ...expense,
      country_note_id: note.id,
      trip_id: note.trip_id,
      category: 'miscellaneous',
    }).subscribe();
  }

  updateExpense(expense: UpdateExpense & { id: string }) {
    this.tripService.updateExpense(expense.id, expense).subscribe();
  }

  deleteExpense(id: string) {
    const expense = this.tripService.trip()?.expenses().get(id);
    if (expense) this.tripService.removeExpense(expense).subscribe();
  }

  formatVisitDate(date: Date): string {
    const day = date.toLocaleDateString('nl-NL', { weekday: 'short', timeZone: 'UTC' });
    const dd  = String(date.getUTCDate()).padStart(2, '0');
    const mm  = String(date.getUTCMonth() + 1).padStart(2, '0');
    const yy  = String(date.getUTCFullYear()).slice(2);

    // Example output: "ma 13-04-'26"
    return `${day} ${dd}-${mm}-'${yy}`;
  }

  private measure() {
    return new Map(this.cards().map(({ nativeElement: el }) =>
      [el.dataset['id']!, el.getBoundingClientRect().top]));
  }

  private playMove(before: Map<string, number>) {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Read all new positions first, before any scrolling or animating
    const after = this.measure();

    for (const { nativeElement: el } of this.cards()) {
      const id = el.dataset['id']!;
      const oldTop = before.get(id);
      if (oldTop === undefined) continue;          // newly added card
      const dy = oldTop - after.get(id)!;
      if (!dy) continue;

      const isTarget = id === this.scrollToId;
      if (isTarget) {
        this.scrollToId = null;
        // Must happen before animate(), so it targets the final position
        el.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      }

      if (reduceMotion) continue;
      el.animate(
        [
          { transform: `translateY(${dy}px)`, zIndex: isTarget ? 2 : 1 },
          { transform: 'translateY(0)', zIndex: isTarget ? 2 : 1 },
        ],
        { duration: 350, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
      );
    }
  }
}
