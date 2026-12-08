import {Component, inject, input, computed, signal, untracked, effect} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import {TripService} from '../../../../services/trip';
import {Place} from '../../../../models/place';
import {PlaceNote, IPlaceNote, UpdatePlaceNote} from '../../../../models/place-note';
import {AuthService} from '../../../../services/auth';
import {RichTextarea} from '../../../../components/ui/rich-textarea/rich-textarea';
import {Cost} from '../../../../components/ui2/cost/cost';
import {NewExpense, UpdateExpense} from '../../../../models/expense';
import { NotificationService } from '../../../../services/notification';
import {OverlayMenu} from '../../../../components/ui/overlay-menu/overlay-menu';
import {OverlayMenuAction} from '../../../../models/overlay-menu';


@Component({
  selector: 'app-notes',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, RichTextarea, Cost, OverlayMenu],
  templateUrl: './notes.html',
  styleUrl: './notes.css'
})
export class Notes {
  place = input.required<Place>();
  tripService = inject(TripService);
  authService = inject(AuthService);
  notificationService = inject(NotificationService);

  // Track which note description has focus for the URL parser
  isAdding = signal(false);

  notes = computed<PlaceNote[]>(() => {
    const order = (note: PlaceNote) => {
      if (!this.authService.canEdit()) return 0;
      if (note.status() === 'excluded') return 3;
      if (note.status() === 'skipped') return 2;
      if (note.isDone()) return 1;
      return 0;
    };

    return [...this.place().notes()].sort((a, b) =>
      order(a) - order(b) || a.id.localeCompare(b.id)
    );
  });

  constructor() {
    effect(() => {
      const place = this.place();
      const notes = place.notes();
      const needsFetching = notes.length > 0 && notes.some(a => !a.descriptionFetched());
      if (needsFetching) {
        untracked(() => {
          this.tripService.fetchPlaceNoteDescriptions(place.id).subscribe();
        });
      }
    });
  }

  readonly noteMenuActions: OverlayMenuAction<PlaceNote>[] = [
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

  onAddNote(text: string) {
    const trimmedText = text.trim();

    if (trimmedText) {
      this.tripService.addPlaceNote(this.place().id, text).subscribe((newNote) => {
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

  updateNote(note: PlaceNote, changes: UpdatePlaceNote, checkExpenses: boolean = true) {
    if (checkExpenses && 'actual_cost' in changes && changes.actual_cost === null) {
      this.removeActual(note);
      return;
    }

    this.tripService.updatePlaceNote(note.id, changes).subscribe({
      next: () => console.log('Updated place note successfully.'),
      error: (err) => console.error('Failed to update note...', err)
    });
  }

  toggleExcluded(note: PlaceNote) {
    if (note.status() !== 'excluded') {
      const hasCost = note.actual_cost() !== null || note.expenses().length > 0;
      if (hasCost) {
        alert('This note has recorded costs — mark it skipped instead, or delete its expenses first.');
        return;
      }
    }
    this.updateNote(note, { status: note.status() === 'excluded' ? 'planned' : 'excluded' });
  }

  toggleSkipped(note: PlaceNote) {
    this.updateNote(note, { status: note.status() === 'skipped' ? 'planned' : 'skipped' });
  }

  deleteNote(note: PlaceNote) {
    this.notificationService.confirmModal(
      {
        title: 'Remove note',
        message: 'Are you sure you want to delete this note?',
        confirmLabel: 'Remove',
        isDanger: true
      },
      () => {
        this.tripService.removePlaceNote(note).subscribe({
          next: () => console.log('Removed place note successfully.'),
          error: (err) => console.error('Failed to remove note...', err)
        });
      }
    );
  }

  removeActual(note: PlaceNote) {
    const expenses = note.expenses();
    const hasExpenses = expenses.length > 0;
    if (!hasExpenses) {
      this.updateNote(note, { actual_cost: null }, false);
      return;
    }

    const total = expenses.reduce((s, e) => s + e.amount(), 0);

    const message = hasExpenses
      ? `This will also remove ${expenses.length} payment(s) totalling €${total}. Are you sure?`
      : `Remove actual cost for this place note?`;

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

  addExpense(note: PlaceNote, expense: NewExpense) {
    this.tripService.addExpense({
      ...expense,
      place_note_id: note.id,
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
}
