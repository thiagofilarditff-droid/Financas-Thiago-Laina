import { describe, expect, it, vi, beforeAll, afterAll } from 'vitest';
import type { Expense, Invoice, InvoiceItem, Snapshot } from './types';
import { nubankCard, seedSnapshot, tvPlan } from './fixtures';
import { buildExpensesView } from './expensesView';

const dezInvoice: Invoice = {
  id: 'inv-dez', cardId: 'c1', dueMonth: '2026-12', dueDate: '2026-12-10', totalCents: 154137,
  paid: false, paidAt: null, pdfPath: null, source: 'pdf',
};
const item = (id: string, description: string, category: string, amountCents: number, extra: Partial<InvoiceItem> = {}): InvoiceItem => ({
  id, invoiceId: 'inv-dez', date: null, description, amountCents, category,
  installmentN: null, installmentTotal: null, planId: null, expenseId: null, ...extra,
});
const items = [
  item('i1', 'MAGAZINE LUIZA', 'Lazer', 15000, { planId: 'plan-tv', installmentN: 2, installmentTotal: 10 }),
  item('i2', 'BIG BOX', 'Alimentação', 3000),
  item('i3', 'REI DO MATE', 'Alimentação', 2000),
];
const s: Snapshot = { ...seedSnapshot, cards: [nubankCard], plans: [tvPlan], invoices: [dezInvoice], items };

describe('buildExpensesView', () => {
  beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 7, 12)); });
  afterAll(() => { vi.useRealTimers(); });

  it('pending: unpaid Pix/boleto expenses and the card bill of the month, by due day; payroll ones never', () => {
    const v = buildExpensesView(s, '2026-11');
    expect(v.pending.map((p) => p.label)).toEqual([
      'Condomínio SQS 214', 'Internet/claro', 'Nubank', // day 10
      'Claro celular Laina', 'Claro celular Valentina', 'Claro Thiago', 'Conta de energia', // day 15
    ]);
    expect(v.pending.some((p) => p.label === 'PNR')).toBe(false);
    const card = v.pending.find((p) => p.kind === 'card')!;
    // No invoice yet: the projected amount shows, but it can only be ticked once the bill is in.
    expect(card).toMatchObject({ cents: 15000, dueDay: 10, invoiceId: null, canToggle: false, projected: true, category: 'Cartão' });
    const condo = v.pending.find((p) => p.refId === 'e-condominio')!;
    expect(condo).toMatchObject({ kind: 'expense', cents: 100000, category: 'Moradia', canToggle: true, canEditAmount: true });
  });

  it('a ticked expense moves to the paid list, with the amount of that month', () => {
    const v = buildExpensesView({ ...s, entries: [{ expenseId: 'e-condominio', month: '2026-11', amountCents: 98000, paid: true, paidAt: null }] }, '2026-11');
    expect(v.pending.some((p) => p.refId === 'e-condominio')).toBe(false);
    expect(v.paid).toEqual([expect.objectContaining({ refId: 'e-condominio', cents: 98000 })]);
  });

  it('one-off expenses of the month are pending too', () => {
    const avulsa: Expense = { ...seedSnapshot.expenses[0], id: 'e-avulsa', name: 'Conserto', isFixed: false, startMonth: '2026-11', dueDay: 20, defaultCents: 35000 };
    expect(buildExpensesView({ ...s, expenses: [...s.expenses, avulsa] }, '2026-11').pending.at(-1))
      .toMatchObject({ refId: 'e-avulsa', cents: 35000, dueDay: 20 });
  });

  it('a card bill already in can be ticked; once paid it is in the paid list', () => {
    const due = buildExpensesView(s, '2026-12').pending.find((p) => p.kind === 'card')!;
    expect(due).toMatchObject({ cents: 154137, invoiceId: 'inv-dez', canToggle: true, projected: false, canEditAmount: false });
    const paid = buildExpensesView({ ...s, invoices: [{ ...dezInvoice, paid: true }] }, '2026-12');
    expect(paid.pending.some((p) => p.kind === 'card')).toBe(false);
    expect(paid.paid).toEqual([expect.objectContaining({ kind: 'card', invoiceId: 'inv-dez' })]);
  });

  it('total of the month and how much is paid (same numbers as the Painel)', () => {
    const v = buildExpensesView(s, '2026-12');
    expect(v.totals).toEqual({ cents: 613329 + 154137, paidCents: 422155 });
  });

  it('categories: registered expenses plus one line per card with its purchases, biggest category first', () => {
    const v = buildExpensesView(s, '2026-12');
    const totals = v.categories.map((c) => c.cents);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    const moradia = v.categories.find((c) => c.category === 'Moradia')!;
    expect(moradia.expenses.map((e) => e.expense.id)).toEqual(['e-condominio', 'e-energia', 'e-internet', 'e-pnr']);
    expect(moradia).toMatchObject({ cents: 26084 + 66594 + 100000 + 40000, cards: [], count: 4 });
    const alimentacao = v.categories.find((c) => c.category === 'Alimentação')!;
    expect(alimentacao).toMatchObject({ cents: 5000, expenses: [], count: 2 });
    expect(alimentacao.cards).toEqual([{ cardId: 'c1', name: 'Nubank', purchases: 2, cents: 5000 }]);
    // The part of the bill with no itemized purchases has its own group, so the groups add up to the total.
    expect(v.categories.find((c) => c.category === 'Sem detalhamento')!.cards[0]).toMatchObject({ purchases: 0, cents: 154137 - 20000 });
    expect(v.categories.reduce((sum, c) => sum + c.cents, 0)).toBe(v.totals.cents);
  });

  it('a card bill not in yet shows as a projected line (no purchase count)', () => {
    const lazer = buildExpensesView(s, '2026-11').categories.find((c) => c.category === 'Lazer')!;
    expect(lazer.cards).toEqual([{ cardId: 'c1', name: 'Nubank', purchases: null, cents: 15000 }]);
  });

  it('payroll deductions of the month, with whose payslip they come from', () => {
    const v = buildExpensesView(s, '2026-12');
    expect(v.payroll.cents).toBe(422155);
    expect(v.payroll.items.map((i) => [i.expense.name, i.personName, i.cents])).toEqual([
      ['Clube da Aeronáutica', null, 26000],
      ['Plano de saúde Laina/Valentina', 'Laina', 258124],
      ['Plano de saúde Thiago', 'Thiago', 67737],
      ['PNR', null, 66594],
      ['Taya Advogados', null, 3700],
    ]);
  });

  it('evolution: the 6 months up to the selected one, stacked by category, crossing the year', () => {
    const v = buildExpensesView(s, '2027-01');
    expect(v.evolution.map((e) => e.month)).toEqual(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
    const dez = v.evolution[4];
    expect(dez.categories.reduce((sum, c) => sum + c.cents, 0)).toBe(613329 + 154137);
    expect(dez.future).toBe(false);
    expect(v.evolution[5].future).toBe(true);
    // Legend: every category that appears in any of the months, in the fixed color order.
    expect(v.evolutionLegend.map((c) => c.category)).toEqual(['Moradia', 'Saúde', 'Telefonia', 'Alimentação', 'Lazer', 'Outras', 'Sem detalhamento']);
  });
});
