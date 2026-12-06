import type { Cents, Month, Snapshot } from './types';
import { buildMonthlyGrid, UNDETAILED_CATEGORY, type MonthlyGrid } from './grid';
import { addMonths, compareMonth, currentMonth } from './month';

export interface DashboardKpis {
  /** Everything that comes in: both net salaries plus the other incomes (e.g. MD). */
  incomeCents: Cents;
  expensesCents: Cents; expensesPaidCents: Cents;
  /** Card invoices due this month (or their projection while the invoice hasn't arrived). */
  cardsCents: Cents; cardsPaidCents: Cents;
  surplusCents: Cents; surplusPct: number;
}
export interface DashboardBar { month: Month; incomeCents: Cents; expensesCents: Cents; future: boolean }
export interface Dashboard {
  month: Month;
  kpis: DashboardKpis;
  incomes: { label: string; cents: Cents }[];
  /** The BAR_MONTHS months up to and including the selected one. */
  bars: DashboardBar[];
  categories: { category: string; cents: Cents; colorIndex: number }[];
}

export const BAR_MONTHS = 6;

function addTo(map: Map<string, Cents>, category: string, cents: Cents) {
  map.set(category, (map.get(category) ?? 0) + cents);
}

/**
 * Fixed order for color identity (styles.css --cat-1..9), independent of however `snapshot.categories`
 * happens to come back from the database (alphabetical, in practice) — "Outras" always keeps the last,
 * neutral slot. A category outside this list (a custom one the household added) falls back to that
 * same neutral slot rather than stealing one of the eight reserved hues.
 */
const STANDARD_CATEGORY_ORDER = ['Moradia', 'Saúde', 'Telefonia', 'Streamings', 'Educação', 'Alimentação', 'Transporte', 'Lazer', 'Outras'];

/** A fixed color slot per category name, so a category keeps the same color across months and never
 *  follows how big its spend ranks this month. The part of an invoice with no itemized purchases
 *  ("Sem detalhamento") is not a category: it gets -1, drawn in a plain neutral distinct from "Outras". */
export function categoryColorIndex(category: string): number {
  if (category === UNDETAILED_CATEGORY) return -1;
  const i = STANDARD_CATEGORY_ORDER.indexOf(category);
  return i === -1 ? STANDARD_CATEGORY_ORDER.length - 1 : i;
}

export function buildDashboard(s: Snapshot, m: Month): Dashboard {
  const grids = new Map<number, MonthlyGrid>();
  const gridFor = (month: Month) => {
    const year = Number(month.slice(0, 4));
    if (!grids.has(year)) grids.set(year, buildMonthlyGrid(s, year));
    return grids.get(year)!;
  };
  const grid = gridFor(m);
  const today = currentMonth();
  const totals = grid.totals[m];

  const incomes = grid.incomeRows
    .filter((r) => r.cells[m].state !== 'none')
    .map((r) => ({
      label: r.key.startsWith('payslip:') ? (s.people.find((p) => p.id === r.refId)?.name ?? r.label) : r.label,
      cents: r.cells[m].cents,
    }));

  let cardsCents = 0;
  let cardsPaidCents = 0;
  const byCategory = new Map<string, Cents>();
  for (const row of grid.expenseRows) {
    const cell = row.cells[m];
    if (cell.state === 'none') continue;
    if (row.kind === 'card') {
      cardsCents += cell.cents;
      if (cell.state === 'paid') cardsPaidCents += cell.cents;
      for (const p of row.breakdown?.[m] ?? []) addTo(byCategory, p.category, p.cents);
    } else {
      const e = s.expenses.find((x) => x.id === row.refId)!;
      addTo(byCategory, e.category, cell.cents);
    }
  }

  // A share chart cannot show negatives (e.g. an invoice whose items exceed its total), so only positive shares stay.
  const categories = [...byCategory].map(([category, cents]) => ({ category, cents, colorIndex: categoryColorIndex(category) }))
    .filter((c) => c.cents > 0)
    .sort((a, b) => b.cents - a.cents);

  const bars = Array.from({ length: BAR_MONTHS }, (_, i) => addMonths(m, i - (BAR_MONTHS - 1))).map((month) => {
    const t = gridFor(month).totals[month];
    return { month, incomeCents: t.incomeCents, expensesCents: t.expectedCents, future: compareMonth(month, today) > 0 };
  });

  const surplusCents = totals.incomeCents - totals.expectedCents;
  return {
    month: m,
    kpis: {
      incomeCents: totals.incomeCents,
      expensesCents: totals.expectedCents, expensesPaidCents: totals.paidCents,
      cardsCents, cardsPaidCents,
      surplusCents,
      surplusPct: totals.incomeCents > 0 ? Math.round((surplusCents / totals.incomeCents) * 100) : 0,
    },
    incomes, bars, categories,
  };
}
