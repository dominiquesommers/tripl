export type CostPrecision = 'whole' | 'cents';

export interface FormattedCostFigure {
  value: string;
  diff: string | null;
  direction: 'saved' | 'overspent' | null;
  accessibleDiff: string | null;
}

/** Formats only the displayed figure; callers retain the original numeric values. */
export function formatCostFigure(
  value: number | null,
  diff: number | undefined,
  precision: CostPrecision,
): FormattedCostFigure {
  const formatAmount = (amount: number) => precision === 'whole'
    ? String(Math.round(amount))
    : amount.toFixed(2).replace('.', ',');

  let formattedValue = '-';
  if (value === 0) formattedValue = 'Free';
  else if (value !== null) {
    const rounded = precision === 'whole' ? Math.round(value) : value;
    formattedValue = precision === 'whole' && value > 0 && rounded === 0
      ? '€ <1'
      : `€ ${formatAmount(rounded)}`;
  }

  if (diff === undefined || Math.abs(diff) < 0.005) {
    return { value: formattedValue, diff: null, direction: null, accessibleDiff: null };
  }

  const direction = diff > 0 ? 'saved' : 'overspent';
  const absoluteDiff = Math.abs(diff);
  const roundedDiff = precision === 'whole' ? Math.round(absoluteDiff) : absoluteDiff;
  const lessThanOne = precision === 'whole' && roundedDiff === 0;
  const formattedDiff = lessThanOne ? '<1' : formatAmount(roundedDiff);

  return {
    value: formattedValue,
    diff: formattedDiff,
    direction,
    accessibleDiff: `${direction === 'saved' ? 'Saved' : 'Overspent'} ${lessThanOne ? 'less than ' : ''}€${lessThanOne ? '1' : formattedDiff}`,
  };
}
