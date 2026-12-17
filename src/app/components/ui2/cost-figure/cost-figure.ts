import { Component, input, computed, inject, effect } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { CostPrecision, formatCostFigure } from './format-cost-figure';
import { CostColumnGroup } from '../cost/cost-column-group';

@Component({
  selector: 'app-cost-figure',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <span class="value-line">
      <span class="value-wrap">
        <span class="value">{{ formattedValue() }}</span>
        @if (ratio() !== null && ratio() !== undefined) {
          <span class="underline">
            @if ((ratio() ?? 0) > 0) { <span class="underline-solid" [style.width.%]="(ratio() ?? 0) * 100"></span> }
            @if ((ratio() ?? 0) < 1) { <span class="underline-dotted" [style.width.%]="(1 - (ratio() ?? 0)) * 100"></span> }
          </span>
        }
      </span>
    </span>
    @if (layout() === 'columns') {
      <span class="diff-cell">
        @if (visibleDiff() !== null) {
          <span class="diff-line">
            <lucide-icon aria-hidden="true" [name]="visibleDiff()! > 0 ? 'move-down' : 'move-up'" [size]="14"
              class="diff-arrow" [class.under]="visibleDiff()! > 0" [class.over]="visibleDiff()! < 0"></lucide-icon>
            <span aria-hidden="true" class="diff-amount" [class.under]="visibleDiff()! > 0" [class.over]="visibleDiff()! < 0">{{ formattedDiff() }}</span>
            <span class="sr-only">{{ accessibleDiff() }}</span>
          </span>
        }
      </span>
    } @else if (visibleDiff() !== null) {
      <span class="diff-line">
        <lucide-icon aria-hidden="true" [name]="(visibleDiff() ?? 0) > 0 ? 'move-down' : 'move-up'" [size]="14"
          class="diff-arrow" [class.under]="(visibleDiff() ?? 0) > 0" [class.over]="(visibleDiff() ?? 0) < 0"></lucide-icon>
        <span aria-hidden="true" class="diff-amount" [class.under]="(visibleDiff() ?? 0) > 0" [class.over]="(visibleDiff() ?? 0) < 0">
          {{ formattedDiff() }}
        </span>
        <span class="sr-only">{{ accessibleDiff() }}</span>
      </span>
    }
  `,
  styleUrl: './cost-figure.css',
  host: {
    '[class.stacked]': "layout() === 'stacked'",
    '[class.columns]': "layout() === 'columns'",
  },
})
export class CostFigure {
  value = input<number | null>(null);
  diff = input<number | undefined>(undefined);
  ratio = input<number | null | undefined>(undefined);
  decimals = input(2);
  precision = input<CostPrecision>('cents');
  compact = input(false);
  compactDecimals = input(1);
  compactThreshold = input(1000);
  layout = input<'inline' | 'stacked' | 'columns'>('inline');

  private group = inject(CostColumnGroup, { optional: true });
  private key = {};

  private formatted = computed(() => formatCostFigure(this.value(), this.diff(), this.precision()));
  accessibleDiff = computed(() => this.formatted().accessibleDiff ?? '');

  formattedValue = computed(() => {
    const value = this.value();
    if (this.layout() !== 'columns' && this.compact() && value !== null && Math.abs(value) >= this.compactThreshold()) {
      const formatted = (value / 1000).toFixed(this.compactDecimals()).replace(/\.0+$/, '').replace('.', ',');
      return `€ ${formatted}k`;
    }
    if (this.layout() !== 'columns' && this.compact() && value !== null && value !== 0) {
      const formatted = this.decimals() > 0 ? value.toFixed(this.decimals()) : String(Math.round(value));
      return `€ ${formatted.replace('.', ',')}`;
    }
    return this.formatted().value;
  });

  visibleDiff = computed(() => {
    const diff = this.diff();
    return diff === undefined || Math.abs(diff) < 0.005 ? null : diff;
  });

  /* compact mode preserves the tab badge's existing display. */
  formattedDiff = computed(() => {
    const diff = this.visibleDiff();
    if (diff === null) return '';
    const abs = Math.abs(diff);

    // compact mode preserves the tab badge's existing display, without the € prefix
    if (this.compact() && this.layout() !== 'columns') {
      if (abs >= this.compactThreshold()) {
        return `${(abs / 1000).toFixed(this.compactDecimals()).replace(/\.0+$/, '').replace('.', ',')}k`;
      }
      return this.decimals() > 0 ? abs.toFixed(this.decimals()).replace('.', ',') : String(Math.round(abs));
    }
    return this.formatted().diff ?? '';

    // if (this.compact() && this.layout() !== 'columns' && Math.abs(diff) >= this.compactThreshold()) {
    //   return `${(Math.abs(diff) / 1000).toFixed(this.compactDecimals()).replace(/\.0+$/, '').replace('.', ',')}k`;
    // }
    // if (this.compact() && this.layout() !== 'columns') {
    //   const amount = this.decimals() > 0 ? Math.abs(diff).toFixed(this.decimals()).replace('.', ',') : String(Math.round(Math.abs(diff)));
    //   return `${amount}`;
    // }
    // const amount = this.formatted().diff ?? '';
    // return amount && this.layout() !== 'columns' ? `${amount}` : amount;
  });

  constructor() {
    effect(() => {
      const length = this.layout() === 'columns' ? (this.formatted().diff?.length ?? 0) : 0;
      this.group?.report(this.key, length);
    });
  }
  ngOnDestroy() { this.group?.release(this.key); }
}
