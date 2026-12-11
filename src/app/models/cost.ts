export const CATEGORY_META: Record<keyof ICostBreakdown, { icon: string; iconColor: string }> = {
  accommodation: { icon: 'hotel',         iconColor: '#5dade2' },
  transport:     { icon: 'car',           iconColor: '#3887be' },
  food:          { icon: 'utensils',      iconColor: '#58d68d' },
  activities:    { icon: 'heart',         iconColor: '#a78bfa' },
  miscellaneous: { icon: 'shopping-bag',  iconColor: '#f39c12' },
};

export type CostSource = 'actual' | 'estimated';

export type ContributionKind =
  | 'booked' | 'tour' | 'spent' | 'remaining'
  | 'done' | 'planned' | 'skipped' | 'excluded';

export interface AggregateCostBreakdown {
  icon?: string;
  iconColor?: string;
  label: string;
  value: number;
  muted?: boolean;
}

export interface CostContribution {
  category: keyof ICostBreakdown;
  kind: ContributionKind;
  group: string;
  label: string;
  quantity?: number;
  unit?: 'night' | 'item';
  icon: string;
  iconColor: string;
  value: number;       // absolute total, never pre-divided
  source: CostSource;
  counted?: boolean;
}

const KIND_ORDER: Record<ContributionKind, number> = {
  booked: 0,
  tour: 1,
  spent: 2,
  remaining: 3,
  done: 4,
  planned: 5,
  skipped: 6,
  excluded: 7,
};

function countedValue(contribution: CostContribution): number {
  return contribution.counted === false ? 0 : contribution.value;
}

export interface ICostBreakdown {
  accommodation: number;
  transport: number;
  food: number;
  activities: number;
  miscellaneous: number;
}

export class CostBreakdown implements ICostBreakdown {
  constructor(
    public accommodation = 0,
    public transport = 0,
    public food = 0,
    public activities = 0,
    public miscellaneous = 0,
    public contributions: CostContribution[] = []
  ) {}

  add(other: ICostBreakdown): CostBreakdown {
    const otherContributions = other instanceof CostBreakdown ? other.contributions : [];
    return new CostBreakdown(
      this.accommodation + other.accommodation,
      this.transport + other.transport,
      this.food + other.food,
      this.activities + other.activities,
      this.miscellaneous + other.miscellaneous,
      [...this.contributions, ...otherContributions]
    );
  }

  static empty(): CostBreakdown {
    return new CostBreakdown();
  }

  static fromContribution(contribution: CostContribution): CostBreakdown {
    const cb = new CostBreakdown();
    (cb as any)[contribution.category] = countedValue(contribution);
    cb.contributions = [contribution];
    return cb;
  }

  get total(): number {
    return this.accommodation + this.transport + this.food + this.activities + this.miscellaneous;
  }

  equals(other: ICostBreakdown): boolean {
    return Math.abs(this.accommodation - other.accommodation) < Number.EPSILON &&
           Math.abs(this.transport - other.transport) < Number.EPSILON &&
           Math.abs(this.food - other.food) < Number.EPSILON &&
           Math.abs(this.activities - other.activities) < Number.EPSILON &&
           Math.abs(this.miscellaneous - other.miscellaneous) < Number.EPSILON;
  }

  clone(): CostBreakdown {
    return new CostBreakdown(
      this.accommodation, this.transport, this.food, this.activities, this.miscellaneous,
      [...this.contributions]
    );
  }

  // ── Derived, read-only views for consumers ──────────────────

  contributionsFor(category: keyof ICostBreakdown): CostContribution[] {
    return this.contributions.filter(c => c.category === category);
  }

  /** Fraction of a category's total that's actual (vs estimated). null = nothing to show. */
  ratio(category: keyof ICostBreakdown, source: CostSource = 'actual'): number | null {
    const entries = this.contributionsFor(category).filter(e => e.counted !== false);
    const total = entries.reduce((s, e) => s + e.value, 0);
    if (total === 0) return null;
    const matched = entries.filter(e => e.source === source).reduce((s, e) => s + e.value, 0);
    return matched / total;
  }

  /** Grouped rows for a category, with display-only entries excluded from totals. */
  breakdown(category: keyof ICostBreakdown): AggregateCostBreakdown[] {
    const groups = new Map<string, CostContribution[]>();
    for (const contribution of this.contributionsFor(category)) {
      const group = groups.get(contribution.group) ?? [];
      group.push(contribution);
      groups.set(contribution.group, group);
    }

    return [...groups.values()].map(entries => {
      const first = entries[0];
      const quantity = entries.reduce((sum, entry) => sum + (entry.quantity ?? 0), 0);
      const unit = first.unit;
      const label = quantity > 0 && unit
        ? `${first.label} (${quantity} ${unit}${quantity === 1 ? '' : 's'})`
        : first.label;
      return {
        kind: first.kind,
        row: {
          label,
          icon: first.icon || undefined,
          iconColor: first.iconColor || undefined,
          value: entries.reduce((sum, entry) => sum + entry.value, 0),
          muted: entries.every(entry => entry.counted === false),
        },
      };
    }).sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.row.label.localeCompare(b.row.label))
      .map(entry => entry.row);
  }
}


export class CostComparison {
  constructor(
    public estimated = CostBreakdown.empty(),
    public actual = CostBreakdown.empty(),
    public improvedEstimate = CostBreakdown.empty()
  ) {}

  add(other: CostComparison): CostComparison {
    return new CostComparison(
      this.estimated.add(other.estimated),
      this.actual.add(other.actual),
      this.improvedEstimate.add(other.improvedEstimate)
    );
  }

  static empty(): CostComparison {
    return new CostComparison();
  }
}
