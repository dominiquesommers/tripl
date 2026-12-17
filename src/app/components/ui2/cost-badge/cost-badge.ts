import { Component, input, output, computed, signal, ChangeDetectionStrategy } from '@angular/core';
import { OverlayModule, ConnectedPosition } from '@angular/cdk/overlay';
import { LucideAngularModule } from 'lucide-angular';
import { CostPopup } from '../cost-popup/cost-popup';
import { Expense, NewExpense, UpdateExpense } from '../../../models/expense';
import { AggregateCostBreakdown, COST_DECIMALS } from '../../../models/cost';
import { CostFigure } from '../cost-figure/cost-figure';

@Component({
  selector: 'app-cost-badge',
  standalone: true,
  imports: [OverlayModule, LucideAngularModule, CostPopup, CostFigure],
  templateUrl: './cost-badge.html',
  styleUrl: './cost-badge.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CostBadge {
  readonly costDecimals = COST_DECIMALS;
  // ─── Inputs ───────────────────────────────────────────────
  readonly       = input<boolean>(false);
  actualReadonly = input<boolean>(false);
  aggregate      = input<boolean>(false);
  excludeEstimated = input<boolean>(false);
  estimatedCost  = input<number | null>(0);
  actualCost     = input<number | null>(null);
  expenses       = input<Expense[] | null>(null);
  breakdown      = input<AggregateCostBreakdown[] | null>(null);
  breakdownTotalLabel = input<string | null>(null);
  budgetLabel = input('Budget');
  budgetReadonly = input<boolean>(false);
  budgetHint = input<string | null>(null);
  decimalPlaces  = input<number>(COST_DECIMALS);
  step           = input<number>(1);
  min            = input<number>(0);
  actualCostMode = input<'manual' | 'derived'>('manual');
  // aggregates only: fraction (0–1) of the displayed value that comes from
  // actualized entries vs. still-budgeted ones — tells you how much of the
  // diff could still move as more entries get an actual cost. Leave unset
  // for a single entry — it falls back to the plain has-actual-or-not case.
  actualRatio      = input<number | null>(null);
  diffLayout       = input<'inline' | 'stacked' | 'columns'>('inline');
  compact          = input<boolean>(false);
  compactDecimals  = input<number>(1);
  compactThreshold = input<number>(1000);

  // ─── Outputs ──────────────────────────────────────────────
  saveEstimated = output<number | null>();
  saveActual    = output<number | null>();
  removeActual  = output<void>();
  addExpense    = output<NewExpense>();
  updateExpense = output<UpdateExpense & { id: string }>();
  deleteExpense = output<string>();
  fetchExpenses = output<void>();
  toggleActualCostMode = output<'manual' | 'derived'>();

  // ─── Overlay state ────────────────────────────────────────
  isOpen = signal(false);

  overlayPositions: ConnectedPosition[] = [
    // Preferred: bottom-right aligned
    { originX: 'end', originY: 'bottom', overlayX: 'end', offsetX: 2, overlayY: 'top', offsetY: 2 },
    // Fallback 1: top-right aligned
    { originX: 'end', originY: 'top', overlayX: 'end', offsetX: 2, overlayY: 'bottom', offsetY: -2 },
    // Fallback 2: bottom-left aligned (if right side overflows)
    { originX: 'start', originY: 'bottom', overlayX: 'start', offsetX: -2, overlayY: 'top', offsetY: 2 },
    // Fallback 3: top-left aligned
    { originX: 'start', originY: 'top', overlayX: 'start', offsetX: -2, overlayY: 'bottom', offsetY: -2 },
  ];

  // ─── Derived display ──────────────────────────────────────
  hasActual = computed(() => this.actualCost() !== null);

  paidAmount = computed(() => {
    const expenses = this.expenses();
    if (!expenses) return 0;
    return expenses.reduce((sum, e) => sum + e.amount(), 0);
  });

  isOverpaid = computed(() => {
    const total = this.actualCost();
    if (total == null) return false;
    const factor = 10 ** COST_DECIMALS;
    const paid = Math.round(this.paidAmount() * factor) / factor;
    const rounded = Math.round(total * factor) / factor;
    return paid > rounded;
  });

  isUnderpaid = computed(() => {
    const total = this.actualCost();
    if (total == null) return false;
    const factor = 10 ** COST_DECIMALS;
    const paid = Math.round(this.paidAmount() * factor) / factor;
    const rounded = Math.round(total * factor) / factor;
    return paid < rounded;
  });

  // anomaly: expenses were recorded but no actual cost has been set to match them against
  hasPayments = computed(() => this.paidAmount() > 0);

  // 0 = nothing paid (dotted), 1 = fully paid (solid), in between = partially paid
  paidRatio = computed(() => {
    const total = this.actualCost();
    if (total == null) return 0;
    const paid = this.paidAmount();
    if (paid === 0 && total <= 0) return 1;
    return Math.min(1, Math.max(0, paid / total));
  });

  // 0 = fully provisional (dotted), 1 = fully settled (solid), in between = mixed.
  underlineRatio = computed(() => this.actualRatio() ?? this.paidRatio());

  displayNumber = computed(() => this.hasActual() ? this.actualCost() : this.estimatedCost());

  diff = computed(() => {
    if (this.excludeEstimated() || !this.hasActual()) return null;
    return (this.estimatedCost() ?? 0) - this.actualCost()!;
  });

  isOver  = computed(() => (this.diff() ?? 0) < 0);
  isUnder = computed(() => (this.diff() ?? 0) > 0);

  // settlement status — independent of the provisional/diff styling,
  // surfaced only as a small dot (error/overpaid), see cost-badge.html
  costStatus = computed(() => {
    if (this.readonly()) return 'readonly';
    const actual = this.actualCost();
    if (actual !== null && this.isOverpaid()) return 'overpaid';
    if (actual !== null && this.isUnderpaid()) return 'underpaid';
    if (actual === null && this.hasPayments()) return 'error';
    return 'default';
  });

  // ─── Overlay handlers ─────────────────────────────────────
  toggle = () => {
    if (this.readonly()) return;
    if (!this.isOpen()) this.fetchExpenses.emit();
    this.isOpen.set(!this.isOpen());
  };

  close = () => this.isOpen.set(false);
}
