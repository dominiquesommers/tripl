import { formatCostFigure } from './format-cost-figure';

describe('formatCostFigure', () => {
  it('rounds whole-euro values without changing exact free values', () => {
    expect(formatCostFigure(18.79, undefined, 'whole').value).toBe('€ 19');
    expect(formatCostFigure(0, undefined, 'whole').value).toBe('Free');
    expect(formatCostFigure(0.37, undefined, 'whole').value).toBe('€ <1');
    expect(formatCostFigure(0.5, undefined, 'whole').value).toBe('€ 1');
  });

  it('rounds whole-euro diffs and shows tiny nonzero diffs as less than one', () => {
    expect(formatCostFigure(0, -0.37, 'whole')).toMatchObject({ diff: '<1', direction: 'overspent' });
    expect(formatCostFigure(0, 0.5, 'whole')).toMatchObject({ diff: '1', direction: 'saved' });
    expect(formatCostFigure(0, 168.53, 'whole')).toMatchObject({ diff: '169', direction: 'saved' });
    expect(formatCostFigure(0, 0.004, 'whole').diff).toBeNull();
    expect(formatCostFigure(0, 0.004, 'cents').diff).toBeNull();
  });

  it('keeps cents in popup precision', () => {
    expect(formatCostFigure(18.79, -168.53, 'cents')).toMatchObject({
      value: '€ 18,79', diff: '168,53', direction: 'overspent', accessibleDiff: 'Overspent €168,53',
    });
  });
});
