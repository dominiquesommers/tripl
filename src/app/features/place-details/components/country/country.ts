import {Component, inject, input, computed, signal, untracked, effect} from '@angular/core';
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

  // ── Estimated costs (editable for daily, read-only for one-time) ──────
  // estimatedCostMap_ = computed<Record<string, number>>(() => {
  //   const c = this.country();
  //   const ps = c.places().filter(p => p.inItinerary);
  //   const cost = c.cost();
  //   const notes = ps.reduce((sum, p) => sum + p.oneTimeCost().estimated.miscellaneous, 0) + c.oneTimeCost().estimated.miscellaneous;
  //   return {
  //     accommodation: c.accommodation_cost() ?? 0,
  //     food: c.food_cost() ?? 0,
  //     miscellaneous: c.miscellaneous_cost() ?? 0,
  //     activities: this.country().cost().estimated.activities,
  //     notes: notes,
  //     transport: cost.estimated.transport
  //   }
  // });

  // ── Aggregates from visits ────────────────────────────────

  // Total planned nights across all visits to this country
  // totalNights_ = computed(() =>
  //   this.country().places().reduce(
  //     (total, p) => total + p.visits().filter(v => v.inItinerary()).reduce((sum, v) => sum + v.nights(), 0), 
  //     0
  //   )
  // );

  // Sum of actual costs across all visits (each visit blends
  // real expenses for elapsed nights + estimates for remaining)
  // visitsCostActual_ = computed(() =>
  //   this.country().places().reduce(
  //     (total, p) => total.add(p.visits().reduce(
  //       (sum, v) => sum.add(v.inItinerary() ? v.cost().actual : CostBreakdown.empty()),
  //       CostBreakdown.empty()
  //     )),
  //     CostBreakdown.empty()
  //   )
  // );

  // actualCostMap_ = computed<Record<string, number | null>>(() => {
  //   const c = this.country();
  //   const ps = c.places().filter(p => p.inItinerary);
  //   const cost = c.cost();
  //   const nights = this.totalNights();
  //   const miscelaneous = this.visitsCostActual().miscellaneous;
  //   const notes = ps.reduce((sum, p) => sum + p.oneTimeCost().actual.miscellaneous, 0) + c.oneTimeCost().actual.miscellaneous;
  //   return {
  //     accommodation: (cost.actual.accommodation > 0 && nights > 0) ? cost.actual.accommodation / nights : null,
  //     food: (cost.actual.food > 0 && nights > 0) ? cost.actual.food / nights : null,
  //     miscellaneous: (miscelaneous > 0 && nights > 0) ? miscelaneous / nights : null,
  //     activities: cost.actual.activities > 0 ? cost.actual.activities : null,
  //     notes: notes > 0 ? notes : null,
  //     transport: cost.actual.transport > 0 ? cost.actual.transport : null
  //   }
  // });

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

  // actualRatioMap_ = computed<Record<string, number | null>>(() => {
  //   // TODO...
  //   return {
  //     accommodation: 1,
  //     food: 1,
  //     miscellaneous: 1,
  //     activities: 1,
  //     notes: 1
  //   };
  //   // const result: Record<string, number> = {};
  //   // for (const cat of this.oneTimeCategories) {
  //   //   const entries = /* your activities/notes filtered to this category */;
  //   //   const total = entries.reduce((sum, e) => sum + (e.actual_cost() ?? e.estimated_cost() ?? 0), 0);
  //   //   const settled = entries.reduce((sum, e) => sum + (e.actual_cost() ?? 0), 0);
  //   //   result[cat.id] = total > 0 ? settled / total : 0;
  //   // }
  //   // return result;
  // });

  // breakdownMap_ = computed<Record<string, AggregateCostBreakdown[]>>(() => {
  //   // TODO...
  //   return {
  //     accommodation: [
  //       {icon: this.getCategoryIcon('accommodation'), iconColor: this.getCategoryColor('accommodation'), label: 'Accommodation', value: 20},
  //       {icon: this.getCategoryIcon('food'), iconColor: this.getCategoryColor('food'), label: 'Food', value: 3},
  //     ],
  //     food: [],
  //     miscellaneous: [],
  //     activities: [],
  //     notes: []
  //   };
  // });
}
