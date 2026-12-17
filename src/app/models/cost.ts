import { Country } from './country';
import type { RouteBooking } from './route-booking';
import { isDevMode } from '@angular/core';

export function dumpCostTree(countries: Country[]): string {
  const KEYS = ['accommodation', 'transport', 'food', 'activities', 'miscellaneous'] as const;
  const fmt = (c: CostComparison) =>
    KEYS.map(k => `${k.slice(0, 3)} ${c.estimated[k].toFixed(2)}→${c.improvedEstimate[k].toFixed(2)}`).join(' | ');
  const lines: string[] = [];
  for (const country of countries.filter(c => c.inItinerary())) {
    lines.push(`${country.name}  ${fmt(country.cost())}`);
    for (const place of country.places().filter(p => p.inItinerary())) {
      lines.push(`  place ${place.name()}  ${fmt(place.cost())}`);
      for (const v of place.visits()) lines.push(`    visit ${v.id} (${v.nights()}n)  ${fmt(v.cost())}`);
    }
    for (const route of country.routes().filter(r => r.inItinerary())) {
      lines.push(`  route ${route.name()}  ${fmt(route.cost())}`);
      for (const t of route.traverses()) lines.push(`    leg ${t.id}  ${fmt(t.cost_())}`);
    }
  }
  return lines.join('\n');
}

export const COST_DECIMALS = 2;

export const CATEGORY_META: Record<keyof ICostBreakdown, { icon: string; iconColor: string }> = {
  accommodation: { icon: 'hotel',         iconColor: '#5dade2' },
  transport:     { icon: 'car',           iconColor: '#3887be' },
  food:          { icon: 'utensils',      iconColor: '#58d68d' },
  activities:    { icon: 'heart',         iconColor: '#f87171' },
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
  budget?: number;
  diff?: number;
  ratio?: number | null;
  muted?: boolean;
}

export interface CostContribution {
  category: keyof ICostBreakdown;
  kind: ContributionKind;
  group: string;
  label: string;
  quantity?: number;
  unit?: 'night' | 'day' | 'item' | 'leg';
  icon: string;
  iconColor: string;
  value: number;       // absolute total, never pre-divided
  budget?: number;
  source: CostSource;
  counted?: boolean;
  section?: CostSection;
}

export type CostSection = keyof ICostBreakdown | 'notes';
export const sectionOf = (c: CostContribution): CostSection => c.section ?? c.category;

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

export interface CostShares {
  accommodation: number;
  food: number;
  activities: number;
}

export const INCLUDED_PCT = 1; // Stored in *_pct fields as an inclusion flag; only > 0 matters.
export type SplitKind = 'tour' | 'leg';

const SPLIT_WEIGHTS: Record<SplitKind, { transport: number; accommodation: number; food: number; activities: number }> = {
  tour: { transport: 1, accommodation: 1, food: 1, activities: 1 },
  leg: { transport: 1, accommodation: 0.5, food: 0.2, activities: 0.5 },
};

export function splitCost(total: number, shares: CostShares, kind: SplitKind): CostBreakdown {
  const weights = SPLIT_WEIGHTS[kind];
  const accommodation = shares.accommodation > 0 ? weights.accommodation : 0;
  const food = shares.food > 0 ? weights.food : 0;
  const activities = shares.activities > 0 ? weights.activities : 0;
  const sum = weights.transport + accommodation + food + activities;
  const breakdown = CostBreakdown.empty();
  breakdown.accommodation = total * accommodation / sum;
  breakdown.food = total * food / sum;
  breakdown.activities = total * activities / sum;
  breakdown.transport = total - breakdown.accommodation - breakdown.food - breakdown.activities;
  return breakdown;
}

export const sharesOf = (booking: RouteBooking, fallback: CostShares): CostShares => ({
  accommodation: booking.accommodation_pct() ?? fallback.accommodation,
  food: booking.food_pct() ?? fallback.food,
  activities: booking.activity_pct() ?? fallback.activities,
});

export function estimateShares(
  routeType: string | undefined,
  isTour: boolean,
  options: { overnight: boolean; includesAccommodation: boolean, includesFood?: boolean, includesActivities?: boolean },
): CostShares {
  if (isTour) return {
    accommodation: options.includesAccommodation ? INCLUDED_PCT : 0,
    food: options.includesFood ? INCLUDED_PCT : 0,
    activities: options.includesActivities ? INCLUDED_PCT : 0,
  };
  const accommodationTypes = new Set(['boat', 'train', 'bus', 'flying']);
  return {
    accommodation: options.overnight && accommodationTypes.has(routeType ?? '') ? INCLUDED_PCT : 0,
    food: options.includesFood ? INCLUDED_PCT : 0,
    activities: options.includesActivities ? INCLUDED_PCT : 0,
  };
}

export function splitContributions(
  total: number,
  shares: CostShares,
  kind: SplitKind,
  meta: {
    kind: ContributionKind;
    source: CostSource;
    group: (category: keyof ICostBreakdown) => string;
    label: (category: keyof ICostBreakdown) => string;
    quantity?: (category: keyof ICostBreakdown) => number | undefined;
    unit?: 'night' | 'day' | 'item' | 'leg';
  },
): CostBreakdown {
  const split = splitCost(total, shares, kind);
  const categories: (keyof ICostBreakdown)[] = ['transport', 'accommodation', 'food', 'activities'];
  return categories.reduce((result, category) => {
    const value = split[category];
    if (value === 0) return result;
    return result.add(CostBreakdown.fromContribution({
      category,
      kind: meta.kind,
      source: meta.source,
      group: meta.group(category),
      label: meta.label(category),
      quantity: meta.quantity?.(category),
      unit: meta.unit,
      icon: CATEGORY_META[category].icon,
      iconColor: CATEGORY_META[category].iconColor,
      value,
    }));
  }, CostBreakdown.empty());
}

export function scaleBreakdownByCategories(
  source: CostBreakdown,
  factors: Partial<Record<keyof ICostBreakdown, number>>,
): CostBreakdown {
  const factorFor = (category: keyof ICostBreakdown) => factors[category] ?? 0;
  const result = new CostBreakdown(
    source.accommodation * factorFor('accommodation'),
    source.transport * factorFor('transport'),
    source.food * factorFor('food'),
    source.activities * factorFor('activities'),
    source.miscellaneous * factorFor('miscellaneous'),
  );
  result.contributions = source.contributions
    .filter(contribution => factorFor(contribution.category) !== 0)
    .map(contribution => {
      const factor = factorFor(contribution.category);
      return {
        ...contribution,
        value: contribution.value * factor,
        quantity: contribution.quantity === undefined ? undefined : contribution.quantity * factor,
      };
    });
  return result;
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
    if (entries.length === 0) return 1;
    const total = entries.reduce((s, e) => s + e.value, 0);
    if (total === 0) return entries.every(e => e.source === 'actual') ? 1 : 0;
    const matched = entries.filter(e => e.source === source).reduce((s, e) => s + e.value, 0);
    return matched / total;
  }

  private static aggregate(entries: CostContribution[]) {
    const counted = entries.filter(e => e.counted !== false);
    const withBudget = counted.filter(e => e.budget !== undefined);
    const budget = withBudget.reduce((s, e) => s + (e.budget ?? 0), 0);
    const total = counted.reduce((s, e) => s + e.value, 0);
    const actual = counted.filter(e => e.source === 'actual').reduce((s, e) => s + e.value, 0);
    const muted = counted.length === 0;
    return {
      value: entries.reduce((s, e) => s + e.value, 0),
      budget: withBudget.length ? budget : undefined,
      diff: withBudget.length && !muted ? budget - total : undefined,
      ratio: muted ? undefined : total === 0 ? (counted.every(e => e.source === 'actual') ? 1 : 0) : actual / total,
      muted,
    };
  }

  private static groupRows(contributions: CostContribution[]): AggregateCostBreakdown[] {
    const groups = new Map<string, CostContribution[]>();
    for (const c of contributions) {
      const key = `${c.category}|${c.group}`;
      const list = groups.get(key) ?? [];
      list.push(c);
      groups.set(key, list);
    }
    return [...groups.values()].map(entries => {
      const first = entries[0];
      const quantity = entries.reduce((s, e) => s + (e.quantity ?? 0), 0);
      const label = quantity > 0 && first.unit
        ? `${first.label} (${quantity}\u00A0${first.unit}${quantity === 1 ? '' : 's'})` : first.label;
      return {
        kind: first.kind,
        row: { label, icon: first.icon || undefined, iconColor: first.iconColor || undefined, ...CostBreakdown.aggregate(entries) },
      };
    }).sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.row.label.localeCompare(b.row.label))
      .map(e => e.row);
  }

  breakdown(category: keyof ICostBreakdown): AggregateCostBreakdown[] {
    return CostBreakdown.groupRows(this.contributionsFor(category));
  }

  /** Rows for one section (or all contributions when omitted). */
  sectionRows(section?: CostSection): AggregateCostBreakdown[] {
    return CostBreakdown.groupRows(section ? this.contributions.filter(c => sectionOf(c) === section) : this.contributions);
  }

  /** One summed row over counted contributions. No section = everything. */
  sectionTotal(section?: CostSection): AggregateCostBreakdown {
    const counted = this.contributions.filter(c => c.counted !== false && (!section || sectionOf(c) === section));
    return { label: section ?? 'total', ...CostBreakdown.aggregate(counted) };
  }

  /** Grouped rows for a category, with display-only entries excluded from totals. */
  breakdown_(category: keyof ICostBreakdown): AggregateCostBreakdown[] {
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
        ? `${first.label} (${quantity}\u00A0${unit}${quantity === 1 ? '' : 's'})`
        : first.label;
      const value = entries.reduce((sum, entry) => sum + entry.value, 0);
      const counted = entries.filter(entry => entry.counted !== false);
      const budgetEntries = counted.filter(entry => entry.budget !== undefined);
      const budget = budgetEntries.reduce((sum, entry) => sum + (entry.budget ?? 0), 0);
      const totalCounted = counted.reduce((sum, entry) => sum + entry.value, 0);
      const actualCounted = counted.filter(entry => entry.source === 'actual').reduce((sum, entry) => sum + entry.value, 0);
      const muted = counted.length === 0;
      const diff = budgetEntries.length && !muted ? budget - totalCounted : undefined;
      const ratio = muted ? undefined : totalCounted === 0
        ? (counted.every(entry => entry.source === 'actual') ? 1 : 0)
        : actualCounted / totalCounted;
      return {
        kind: first.kind,
        row: {
          label,
          icon: first.icon || undefined,
          iconColor: first.iconColor || undefined,
          value,
          budget: budgetEntries.length ? budget : undefined,
          diff,
          ratio,
          muted,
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

const BREAKDOWN_CATEGORIES: (keyof ICostBreakdown)[] = ['accommodation', 'transport', 'food', 'activities', 'miscellaneous'];
const BREAKDOWN_TOLERANCE = 0.005;

/** Confirms aggregate rows reconcile to a comparison's estimate and projection. */
export function assertCostComparisonBreakdown(comparison: CostComparison, category: keyof ICostBreakdown): boolean {
  const rows = comparison.improvedEstimate.breakdown(category).filter(row => !row.muted);
  const projected = rows.reduce((sum, row) => sum + row.value, 0);
  const budget = rows.reduce((sum, row) => sum + (row.budget ?? 0), 0);
  const diff = rows.reduce((sum, row) => sum + (row.diff ?? 0), 0);
  const expectedBudget = comparison.estimated[category];
  const expectedProjected = comparison.improvedEstimate[category];
  const valid = Math.abs(projected - expectedProjected) < BREAKDOWN_TOLERANCE &&
    Math.abs(budget - expectedBudget) < BREAKDOWN_TOLERANCE &&
    Math.abs(diff - (expectedBudget - expectedProjected)) < BREAKDOWN_TOLERANCE;
  if (isDevMode()) console.assert(valid, `Cost breakdown mismatch for ${category}`, { projected, expectedProjected, budget, expectedBudget, diff, expectedDiff: expectedBudget - expectedProjected });
  return valid;
}

export function assertCostComparisonBreakdowns(comparison: CostComparison): boolean {
  return BREAKDOWN_CATEGORIES.map(category => assertCostComparisonBreakdown(comparison, category)).every(Boolean);
}

export const MODE_LABEL: Record<string, string> = {
  flying: 'Flight', driving: 'Car', bus: 'Bus', train: 'Train', boat: 'Boat',
  walking: 'Walk', twowheeler: 'Scooter', taxi: 'Taxi', other: 'Other',
};

/** Shared group keys and labels, so a tour's share merges across place, visit and leg. */
export function tourRow(category: keyof ICostBreakdown, routeType?: string) {
  if (category === 'transport') {
    const type = routeType ?? 'other';
    return { group: `tour:${type}`, label: `${MODE_LABEL[type] ?? 'Other'} tour` };
  }
  return { group: category === 'accommodation' ? 'tour' : `tour-${category}`, label: `Tour ${category}` };
}

/** Booked part + estimated rest. Budget and quantity are carried exactly once. */
export function tourContributions(a: {
  category: keyof ICostBreakdown; group: string; label: string;
  quantity: number; unit: 'night' | 'day';
  actual: number; projected: number; budget: number;
}): CostBreakdown {
  const base = { category: a.category, kind: 'tour' as const, group: a.group, label: a.label, unit: a.unit, ...CATEGORY_META[a.category] };
  let result = CostBreakdown.empty();
  if (a.actual !== 0 || (a.budget !== 0 && a.projected === 0)) {
    result = result.add(CostBreakdown.fromContribution({ ...base, quantity: a.quantity, value: a.actual, budget: a.budget, source: 'actual' }));
  }
  const rest = a.projected - a.actual;
  if (rest !== 0) {
    const carried = result.contributions.length > 0;
    result = result.add(CostBreakdown.fromContribution({
      ...base, quantity: carried ? 0 : a.quantity, value: rest, budget: carried ? 0 : a.budget, source: 'estimated',
    }));
  }
  return result;
}

/** One contribution per category from a (projection, budget) pair. */
export function pairContributions(
  projected: ICostBreakdown, budget: ICostBreakdown,
  meta: (c: keyof ICostBreakdown) => Pick<CostContribution, 'kind' | 'source' | 'group' | 'label' | 'quantity' | 'unit'>,
): CostBreakdown {
  return (['transport', 'accommodation', 'food', 'activities'] as const).reduce((acc, category) => {
    if (projected[category] === 0 && budget[category] === 0) return acc;
    return acc.add(CostBreakdown.fromContribution({
      ...meta(category), category, ...CATEGORY_META[category], value: projected[category], budget: budget[category],
    }));
  }, CostBreakdown.empty());
}

/** Status groups (Done, Still planned, Skipped, Excluded) for activities and notes. */
export interface OneTimeItem {
  status(): string; isDone(): boolean; projectedCost(): number; estimated_cost(): number | null | undefined;
}

export function oneTimeContributions(
  items: OneTimeItem[], category: 'activities' | 'miscellaneous', section: CostSection = category,
): CostBreakdown {
  const kinds = [['done', 'Done'], ['planned', 'Still planned'], ['skipped', 'Skipped'], ['excluded', 'Excluded']] as const;
  const classify = (i: OneTimeItem) =>
    i.status() === 'excluded' ? 'excluded' : i.status() === 'skipped' ? 'skipped' : i.isDone() ? 'done' : 'planned';
  let result = CostBreakdown.empty();
  for (const [kind, label] of kinds) {
    const matching = items.filter(i => classify(i) === kind);
    if (!matching.length) continue;
    const projected = matching.reduce((s, i) => s + i.projectedCost(), 0);
    const estimated = matching.reduce((s, i) => s + (i.estimated_cost() ?? 0), 0);
    const displayOnly = kind === 'excluded';
    if (displayOnly && estimated === 0) continue;
    result = result.add(CostBreakdown.fromContribution({
      category, section, kind, group: kind, label, quantity: matching.length, unit: 'item', ...CATEGORY_META[category],
      value: displayOnly ? estimated : projected, budget: displayOnly ? undefined : estimated,
      source: kind === 'done' || kind === 'skipped' ? 'actual' : 'estimated', counted: !displayOnly,
    }));
  }
  return result;
}

// ── Panel model: the same six rows for a country, the trip, and list entries ──

const PANEL_SECTIONS = [
  { section: 'accommodation', label: 'Accommodation', cadence: 'daily', icon: 'hotel', iconColor: '#5dade2' },
  { section: 'food', label: 'Food & Drink', cadence: 'daily', icon: 'utensils', iconColor: '#58d68d' },
  { section: 'miscellaneous', label: 'Miscellaneous', cadence: 'daily', icon: 'shopping-bag', iconColor: '#f39c12' },
  { section: 'activities', label: 'Activities', cadence: 'once', icon: 'heart', iconColor: '#a78bfa' },
  { section: 'notes', label: 'Notes', cadence: 'once', icon: 'notebook-pen', iconColor: '#f87171' },
  { section: 'transport', label: 'Transport', cadence: 'once', icon: 'mouse-pointer-2', iconColor: '#8e8e93' },
] as const;

export interface CostPanelRow extends AggregateCostBreakdown {
  section: CostSection;
  cadence: 'daily' | 'once';
  perNight?: { value: number; diff?: number };   // exact, never rounded
  breakdown: AggregateCostBreakdown[];
}

export function costPanelRows(cost: CostComparison, nights: number): CostPanelRow[] {
  const projected = cost.improvedEstimate;
  return PANEL_SECTIONS.map(def => {
    const total = projected.sectionTotal(def.section);
    const perNight = def.cadence === 'daily' && nights > 0
      ? { value: total.value / nights, diff: total.diff === undefined ? undefined : total.diff / nights }
      : undefined;
    return {
      ...total, label: def.label, icon: def.icon, iconColor: def.iconColor,
      section: def.section, cadence: def.cadence, perNight, breakdown: projected.sectionRows(def.section),
    };
  });
}

/** Category totals as plain rows, empty ones dropped. For list entries and trip popups. */
export function categoryRows(cost: CostComparison): AggregateCostBreakdown[] {
  return costPanelRows(cost, 0)
    .filter(r => r.value !== 0 || (r.budget ?? 0) !== 0)
    .map(({ section, cadence, perNight, breakdown, ...row }) => row);
}

export function costSummary(cost: CostComparison) {
  const projected = cost.improvedEstimate;
  return {
    value: projected.total,
    budget: cost.estimated.total,
    diff: cost.estimated.total - projected.total,
    ratio: projected.sectionTotal().ratio,
  };
}