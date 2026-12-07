import type { Cents, Expense, Month, Snapshot } from './types';
import { UNDETAILED_CATEGORY } from './grid';
import { addMonths, compareMonth, currentMonth } from './month';
import { categoryColorIndex, gridCache, monthCategoryTotals } from './dashboard';

/** Something to pay this month: a registered expense (Pix/boleto) or a card bill. */
export interface PayableBill {
  key: string; kind: 'expense' | 'card'; refId: string; invoiceId: string | null;
  label: string; category: string; dueDay: number | null; cents: Cents;
  /** A card bill whose invoice hasn't been imported yet: its amount is a projection. */
  projected: boolean;
  /** Card bills can only be ticked once their invoice is in. */
  canToggle: boolean;
  /** Only an expense's amount can be changed here (a card bill comes from its invoice). */
  canEditAmount: boolean;
}
export interface CategoryGroup {
  category: string; colorIndex: number; cents: Cents;
  /** Registered expenses of the month in this category. */
  expenses: { expense: Expense; cents: Cents; paid: boolean }[];
  /** One line per card: its purchases in this category (`purchases` is null while the bill is only projected). */
  cards: { cardId: string; name: string; purchases: number | null; cents: Cents }[];
  count: number;
}
export interface ExpensesView {
  month: Month;
  totals: { cents: Cents; paidCents: Cents };
  pending: PayableBill[];
  paid: PayableBill[];
  categories: CategoryGroup[];
  payroll: { cents: Cents; items: { expense: Expense; personName: string | null; cents: Cents }[] };
  /** EVOLUTION_MONTHS months up to the selected one, spending stacked by category. */
  evolution: { month: Month; future: boolean; categories: { category: string; cents: Cents; colorIndex: number }[] }[];
  /** Every category in `evolution`, in the fixed color order ("Sem detalhamento" last). */
  evolutionLegend: { category: string; colorIndex: number }[];
}

export const EVOLUTION_MONTHS = 6;

const byName = (a: string, b: string) => a.localeCompare(b, 'pt-BR');
const legendOrder = (i: number) => (i < 0 ? Number.MAX_SAFE_INTEGER : i);

export function buildExpensesView(s: Snapshot, m: Month): ExpensesView {
  const gridFor = gridCache(s);
  const grid = gridFor(m);
  const totals = grid.totals[m];

  const pending: PayableBill[] = [];
  const paid: PayableBill[] = [];
  const groups = new Map<string, CategoryGroup>();
  const group = (category: string) => {
    if (!groups.has(category)) {
      groups.set(category, { category, colorIndex: categoryColorIndex(category), cents: 0, expenses: [], cards: [], count: 0 });
    }
    return groups.get(category)!;
  };
  const payroll: ExpensesView['payroll'] = { cents: 0, items: [] };

  for (const row of grid.expenseRows) {
    const cell = row.cells[m];
    if (cell.state === 'none') continue;
    if (row.kind === 'card') {
      const card = s.cards.find((c) => c.id === row.refId)!;
      const invoice = s.invoices.find((i) => i.cardId === card.id && i.dueMonth === m) ?? null;
      const bill: PayableBill = {
        key: row.key, kind: 'card', refId: card.id, invoiceId: invoice?.id ?? null, label: card.name, category: 'Cartão',
        dueDay: card.dueDay, cents: cell.cents, projected: invoice === null, canToggle: invoice !== null, canEditAmount: false,
      };
      if (cell.cents > 0) (cell.state === 'paid' ? paid : pending).push(bill);
      const items = invoice ? s.items.filter((i) => i.invoiceId === invoice.id) : [];
      for (const part of row.breakdown?.[m] ?? []) {
        const purchases = invoice
          ? (part.category === UNDETAILED_CATEGORY ? 0 : items.filter((i) => i.category === part.category).length)
          : null;
        const g = group(part.category);
        g.cards.push({ cardId: card.id, name: card.name, purchases, cents: part.cents });
        g.cents += part.cents;
        g.count += purchases ?? 0;
      }
    } else {
      const expense = s.expenses.find((e) => e.id === row.refId)!;
      const isPaid = cell.state === 'paid';
      const g = group(expense.category);
      g.expenses.push({ expense, cents: cell.cents, paid: isPaid });
      g.cents += cell.cents;
      g.count += 1;
      if (expense.payrollDeducted) {
        payroll.cents += cell.cents;
        payroll.items.push({ expense, cents: cell.cents, personName: s.people.find((p) => p.id === expense.personId)?.name ?? null });
        continue;
      }
      (isPaid ? paid : pending).push({
        key: row.key, kind: 'expense', refId: expense.id, invoiceId: null, label: expense.name, category: expense.category,
        dueDay: expense.dueDay, cents: cell.cents, projected: false, canToggle: true, canEditAmount: true,
      });
    }
  }

  const byDue = (a: PayableBill, b: PayableBill) => (a.dueDay ?? 99) - (b.dueDay ?? 99) || byName(a.label, b.label);
  pending.sort(byDue);
  paid.sort(byDue);
  payroll.items.sort((a, b) => byName(a.expense.name, b.expense.name));

  const categories = [...groups.values()]
    // The un-itemized part of a bill can be negative (items above the total): only keep it when it adds something.
    .filter((g) => g.expenses.length > 0 || g.cents > 0)
    .map((g) => ({ ...g, expenses: [...g.expenses].sort((a, b) => byName(a.expense.name, b.expense.name)) }))
    .sort((a, b) => b.cents - a.cents);

  const today = currentMonth();
  const evolution = Array.from({ length: EVOLUTION_MONTHS }, (_, i) => addMonths(m, i - (EVOLUTION_MONTHS - 1))).map((month) => ({
    month, future: compareMonth(month, today) > 0, categories: monthCategoryTotals(s, gridFor(month), month),
  }));
  const seen = new Map<string, number>();
  for (const e of evolution) for (const c of e.categories) seen.set(c.category, c.colorIndex);
  const evolutionLegend = [...seen].map(([category, colorIndex]) => ({ category, colorIndex }))
    .sort((a, b) => legendOrder(a.colorIndex) - legendOrder(b.colorIndex) || byName(a.category, b.category));

  return {
    month: m, totals: { cents: totals.expectedCents, paidCents: totals.paidCents },
    pending, paid, categories, payroll, evolution, evolutionLegend,
  };
}
