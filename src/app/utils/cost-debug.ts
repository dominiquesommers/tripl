import type { Country } from '../models/country';
import type { CostComparison } from '../models/cost';

const KEYS = ['accommodation', 'transport', 'food', 'activities', 'miscellaneous'] as const;
const fmt = (c: CostComparison) =>
  KEYS.map(k => `${k.slice(0, 3)} ${c.estimated[k].toFixed(2)}→${c.improvedEstimate[k].toFixed(2)}`).join(' | ');

export function dumpCostTree(countries: Country[]): string {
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