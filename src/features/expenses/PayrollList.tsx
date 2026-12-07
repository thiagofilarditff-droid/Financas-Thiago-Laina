import { useState } from 'react';
import type { ExpensesView } from '../../domain/expensesView';
import { formatBRL } from '../../domain/money';
import { ChevronIcon, PayslipIcon } from '../dashboard/icons';

/** Expenses taken straight from a payslip: they never need paying by hand. */
export default function PayrollList({ view }: { view: ExpensesView }) {
  const [open, setOpen] = useState(false);
  const { items, cents } = view.payroll;
  return (
    <section className="rounded-card border border-line bg-card px-5 py-1">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} disabled={items.length === 0}
        className="grid w-full grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-3 py-3 text-left hover:text-accent disabled:hover:text-fg">
        <span className="text-muted"><ChevronIcon open={open} /></span>
        <span className="flex min-w-0 items-center gap-2 text-[0.95rem] font-semibold">
          <span className="text-muted"><PayslipIcon /></span>Desconto em folha
          <span className="text-[0.78rem] font-normal text-muted">
            {items.length === 0 ? 'nenhuma neste mês' : items.length === 1 ? '1 despesa' : `${items.length} despesas`}
          </span>
        </span>
        <span className="w-[120px] text-right font-mono font-semibold tabular-nums">{formatBRL(cents, { symbol: true })}</span>
      </button>
      {open && (
        <ul className="mb-3 ml-7 rounded-inner border border-line px-4 py-1">
          {items.map((i) => (
            <li key={i.expense.id} className="flex items-center justify-between gap-4 border-b border-line py-2.5 last:border-b-0">
              <div>
                <div className="font-semibold">{i.expense.name}</div>
                <div className="text-[0.78rem] text-muted">
                  {i.expense.category}{i.personName ? ` · contracheque de ${i.personName}` : ''}
                </div>
              </div>
              <div className="font-mono font-semibold whitespace-nowrap tabular-nums">{formatBRL(i.cents, { symbol: true })}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
