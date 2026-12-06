import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { seedSnapshot, nubankCard, tvPlan } from './fixtures';
import { buildDashboard, categoryColorIndex } from './dashboard';
import { compareMonth, currentMonth } from './month';
import type { Invoice, Snapshot } from './types';

const dezInvoice: Invoice = {
  id: 'inv-dez', cardId: 'c1', dueMonth: '2026-12', dueDate: '2026-12-10', totalCents: 154137,
  paid: false, paidAt: null, pdfPath: null, source: 'manual',
};

const s: Snapshot = { ...seedSnapshot, cards: [nubankCard], plans: [tvPlan], invoices: [dezInvoice] };

describe('buildDashboard', () => {
  // "Today" is Nov/2026 for every test here (bars, limit used).
  let d: ReturnType<typeof buildDashboard>;
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 21, 12));
    d = buildDashboard(s, '2026-11');
  });
  afterAll(() => { vi.useRealTimers(); });

  it('KPIs: income (salaries + other incomes), expenses and how much of them is paid, cards, surplus', () => {
    expect(d.kpis.incomeCents).toBe(2630628); // Thiago 11.835,24 + Laina 13.071,04 + MD 1.400,00
    expect(d.kpis.expensesCents).toBe(613329 + 15000);
    expect(d.kpis.expensesPaidCents).toBe(422155); // payroll-deducted ones are always paid
    expect(d.kpis.cardsCents).toBe(15000); // projected TV installment, no invoice yet
    expect(d.kpis.cardsPaidCents).toBe(0);
    expect(d.kpis.surplusCents).toBe(d.kpis.incomeCents - d.kpis.expensesCents);
    expect(d.kpis.surplusPct).toBe(Math.round((d.kpis.surplusCents / d.kpis.incomeCents) * 100));
  });

  it('cards: a paid invoice counts as paid', () => {
    const paid = buildDashboard({ ...s, invoices: [{ ...dezInvoice, paid: true }] }, '2026-12');
    expect(paid.kpis.cardsCents).toBe(154137);
    expect(paid.kpis.cardsPaidCents).toBe(154137);
    expect(paid.kpis.expensesPaidCents).toBe(422155 + 154137);
  });

  it('surplusPct is 0 without income', () => {
    expect(buildDashboard({ ...s, payslips: [], incomes: [] }, '2026-11').kpis.surplusPct).toBe(0);
  });

  it('lists the month incomes by person or income name', () => {
    expect(d.incomes.map((i) => i.label)).toEqual(['Thiago', 'Laina', 'Defesa']);
    expect(d.incomes[2].cents).toBe(140000);
  });

  it('bars: the 6 months up to the selected one, future after the current month', () => {
    expect(d.bars.map((b) => b.month)).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    for (const b of d.bars) expect(b.future).toBe(compareMonth(b.month, currentMonth()) > 0);
    expect(d.bars[5]).toMatchObject({ incomeCents: 2630628, expensesCents: 628329 });
  });

  it('bars cross the year boundary', () => {
    const feb = buildDashboard(s, '2027-02');
    expect(feb.bars.map((b) => b.month)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02']);
    expect(feb.bars[3]).toMatchObject({ month: '2026-12', expensesCents: 613329 + 154137 });
    expect(feb.bars[4]).toMatchObject({ month: '2027-01', incomeCents: 2630628, expensesCents: 613329 + 15000, future: true });
  });

  it('categories are sorted descending, drop zeros and include Saúde = 325861', () => {
    const cents = d.categories.map((c) => c.cents);
    expect(cents).toEqual([...cents].sort((a, b) => b - a));
    expect(cents.every((c) => c > 0)).toBe(true);
    expect(d.categories.find((c) => c.category === 'Saúde')!.cents).toBe(325861);
    // Taya + Clube + projected TV installment (plan without real items → Outras)
    expect(d.categories.find((c) => c.category === 'Outras')!.cents).toBe(3700 + 26000 + 15000);
    expect(d.categories.reduce((sum, c) => sum + c.cents, 0)).toBe(d.kpis.expensesCents);
  });

  it('each category keeps the same color slot regardless of its rank by amount, or of the order `categories` comes back in', () => {
    // Saúde is the biggest category some months and Outras the biggest in others; the color must not
    // follow that ranking, or a category would change color from one month to the next. It also must
    // not follow snapshot.categories' own order (the database returns those alphabetically).
    const bySlot = Object.fromEntries(d.categories.map((c) => [c.category, c.colorIndex]));
    expect(bySlot['Moradia']).toBe(0);
    expect(bySlot['Saúde']).toBe(1);
    expect(bySlot['Telefonia']).toBe(2);
    expect(bySlot['Outras']).toBe(8);
    // A category outside the standard nine (a custom one the household added) falls back to the same
    // neutral slot as "Outras", never one of the eight reserved hues.
    expect(categoryColorIndex('Pets')).toBe(8);
    // The un-itemized part of an invoice is not "Outras": it gets its own slot.
    expect(categoryColorIndex('Sem detalhamento')).toBe(-1);
  });
});
