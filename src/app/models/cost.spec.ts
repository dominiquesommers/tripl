import { assertCostComparisonBreakdown, CostBreakdown, CostComparison, estimateShares, sharesOf, splitContributions, splitCost } from './cost';

describe('route booking weighted cost splits', () => {
  const noShares = { accommodation: 0, food: 0, activities: 0 };

  it('splits tour prices equally between transport and included categories', () => {
    const twoIncluded = splitCost(90, { accommodation: 1, food: 1, activities: 0 }, 'tour');
    expect(twoIncluded.transport).toBe(30);
    expect(twoIncluded.accommodation).toBe(30);
    expect(twoIncluded.food).toBe(30);

    const allIncluded = splitCost(100, { accommodation: 1, food: 1, activities: 1 }, 'tour');
    expect([allIncluded.transport, allIncluded.accommodation, allIncluded.food, allIncluded.activities])
      .toEqual([25, 25, 25, 25]);
  });

  it('uses the smaller leg weights for included categories', () => {
    const foodOnly = splitCost(120, { accommodation: 0, food: 1, activities: 0 }, 'leg');
    expect(foodOnly.food).toBe(20);
    expect(foodOnly.transport).toBe(100);
    expect(splitCost(100, noShares, 'leg').transport).toBe(100);
  });

  it('uses estimate inclusion flags for overnight legs and tours', () => {
    expect(estimateShares('boat', false, { overnight: true, includesAccommodation: false }))
      .toEqual({ accommodation: 1, food: 0, activities: 0 });
    expect(estimateShares('flying', false, { overnight: false, includesAccommodation: false }))
      .toEqual(noShares);
    expect(estimateShares('bus', true, { overnight: false, includesAccommodation: true }))
      .toEqual({ accommodation: 1, food: 0, activities: 0 });
    expect(estimateShares('bus', true, { overnight: false, includesAccommodation: false }))
      .toEqual(noShares);
  });

  it('uses null flags as estimate fallbacks and treats explicit zero as excluded', () => {
    const booking = {
      accommodation_pct: () => null,
      food_pct: () => 0,
      activity_pct: () => 20,
    } as any;
    expect(sharesOf(booking, { accommodation: 1, food: 1, activities: 0 }))
      .toEqual({ accommodation: 1, food: 0, activities: 20 });
  });

  it('ignores the magnitude of a positive inclusion flag', () => {
    const shares20 = { accommodation: 0, food: 20, activities: 0 };
    const shares1 = { accommodation: 0, food: 1, activities: 0 };
    expect(splitCost(100, shares20, 'leg')).toEqual(splitCost(100, shares1, 'leg'));
  });

  it('keeps contribution totals and breakdowns equal to the weighted split', () => {
    const flags = { accommodation: 1, food: 1, activities: 0 };
    const expected = splitCost(90, flags, 'tour');
    const contributionSplit = splitContributions(90, flags, 'tour', {
      kind: 'tour', source: 'actual',
      group: category => `tour-${category}`,
      label: category => `Tour ${category}`,
      quantity: () => 1,
      unit: 'day',
    });

    expect(contributionSplit.total).toBe(expected.total);
    expect(contributionSplit.accommodation).toBe(expected.accommodation);
    expect(contributionSplit.food).toBe(expected.food);
    expect(contributionSplit.transport).toBe(expected.transport);
    expect(contributionSplit.breakdown('food')[0].value).toBe(expected.food);
    expect(contributionSplit.ratio('food')).toBe(1);
  });

  it('adds independently split overlapping bookings', () => {
    const first = splitContributions(100, { accommodation: 1, food: 0, activities: 0 }, 'leg', {
      kind: 'booked', source: 'actual', group: category => `leg-${category}`, label: category => `Booked ${category}`,
    });
    const second = splitContributions(100, { accommodation: 0, food: 1, activities: 1 }, 'leg', {
      kind: 'booked', source: 'actual', group: category => `leg-${category}`, label: category => `Booked ${category}`,
    });
    const result = first.add(second);
    expect(result.total).toBeCloseTo(200);
    expect(result.breakdown('food')[0].value).toBeCloseTo(100 * 0.2 / 1.7);
  });

  it('keeps aggregate row budgets, projections and diffs reconciled, including free skipped and excluded rows', () => {
    const improved = CostBreakdown.empty();
    const add = (value: number, budget: number | undefined, source: 'actual' | 'estimated', group: string, counted = true) =>
      improved.contributions.push({
        category: 'activities', kind: group as any, group, label: group, value, budget, source, counted,
        icon: 'heart', iconColor: '#f87171'
      });
    add(39.37, 50, 'actual', 'done');
    add(40, 40, 'estimated', 'planned');
    add(0, 25, 'actual', 'skipped');
    add(25, undefined, 'estimated', 'excluded', false);
    improved.activities = 79.37;
    const tripRow = (category: 'accommodation' | 'food' | 'miscellaneous', kind: 'tour' | 'booked' | 'spent' | 'remaining', group: string, value: number, budget: number, source: 'actual' | 'estimated') =>
      CostBreakdown.fromContribution({ category, kind, group, label: group, value, budget, source, icon: 'circle', iconColor: '#fff' });
    const accommodation = tripRow('accommodation', 'booked', 'Booked, breakfast included', 227, 240, 'actual');
    const food = tripRow('food', 'tour', 'Tour food', 20, 20, 'actual')
      .add(tripRow('food', 'booked', 'Board', 12, 10, 'actual'))
      .add(tripRow('food', 'spent', 'Expenses', 8, 15, 'actual'))
      .add(tripRow('food', 'remaining', 'Remaining budget', 15, 15, 'estimated'));
    const miscellaneous = tripRow('miscellaneous', 'spent', 'Expenses', 4, 5, 'actual')
      .add(tripRow('miscellaneous', 'remaining', 'Remaining budget', 5, 5, 'estimated'));
    const comparison = new CostComparison(
      new CostBreakdown(240, 0, 60, 115, 10), CostBreakdown.empty(),
      improved.add(accommodation).add(food).add(miscellaneous)
    );

    const rows = improved.breakdown('activities');
    expect(rows.find(row => row.label === 'done')?.diff).toBeCloseTo(10.63);
    expect(rows.find(row => row.label === 'planned')?.diff).toBeCloseTo(0);
    expect(rows.find(row => row.label === 'skipped')?.value).toBe(0);
    expect(rows.find(row => row.label === 'skipped')?.ratio).toBe(1);
    expect(rows.find(row => row.label === 'excluded')).toMatchObject({ muted: true, diff: undefined, ratio: undefined });
    expect(rows.reduce((sum, row) => sum + (row.muted ? 0 : row.value), 0)).toBeCloseTo(79.37);
    expect(rows.reduce((sum, row) => sum + (row.muted ? 0 : row.budget ?? 0), 0)).toBe(115);
    expect(rows.reduce((sum, row) => sum + (row.muted ? 0 : row.diff ?? 0), 0)).toBeCloseTo(35.63);
    expect(assertCostComparisonBreakdown(comparison, 'activities')).toBe(true);
    expect(assertCostComparisonBreakdown(comparison, 'accommodation')).toBe(true);
    expect(assertCostComparisonBreakdown(comparison, 'food')).toBe(true);
    expect(assertCostComparisonBreakdown(comparison, 'miscellaneous')).toBe(true);
  });
});
