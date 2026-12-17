import { Directive, computed, signal } from '@angular/core';

/** Shares one diff-column width between all cost figures inside it. */
@Directive({
  selector: '[costColumnGroup]',
  standalone: true,
  host: { '[style.--cost-diff-col]': 'width()' },
})
export class CostColumnGroup {
  private lengths = signal(new Map<object, number>());

  readonly width = computed<string | null>(() => {
    const values = [...this.lengths().values()];
    if (!values.length) return null;                 // nothing reported yet: CSS fallback applies
    const longest = Math.max(...values);
    return longest ? `calc(8px + ${longest}ch)` : '0px';   // arrow + digits
  });

  report(key: object, length: number) {
    this.lengths.update(m => new Map(m).set(key, length));
  }
  release(key: object) {
    this.lengths.update(m => { const n = new Map(m); n.delete(key); return n; });
  }
}