import type { ExpensesView } from '../../domain/expensesView';
import { formatBRL } from '../../domain/money';
import { monthLabel } from '../../domain/month';
import { TrendDownIcon } from '../dashboard/icons';

/** Total spending of the month and how much of it is paid (same numbers as the Painel). */
export default function MonthTotal({ view }: { view: ExpensesView }) {
  const { cents, paidCents } = view.totals;
  const pendingCents = Math.max(0, cents - paidCents);
  const pct = cents > 0 ? Math.round((paidCents / cents) * 100) : 0;
  const top = view.categories.slice(0, 3);
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-card border border-line bg-card px-5 py-4">
      <h2 className="flex items-center gap-2 text-[0.95rem] font-semibold">
        <span className="text-muted"><TrendDownIcon /></span>Total das despesas no mês
      </h2>
      <div>
        <div className="font-mono text-[1.9rem] font-bold leading-tight whitespace-nowrap tabular-nums">
          {formatBRL(cents, { symbol: true })}
        </div>
        <div className="text-[0.8rem] text-muted">{monthLabel(view.month)}</div>
      </div>
      <div className="grid gap-1.5">
        <div className="h-2 overflow-hidden rounded-full bg-track" aria-hidden>
          <div className="h-full rounded-full bg-good" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
        </div>
        <dl className="grid grid-cols-2 gap-2 text-[0.8rem]">
          <div><dt className="text-muted">Pago</dt><dd className="font-mono font-semibold tabular-nums text-good">{formatBRL(paidCents, { symbol: true })}</dd></div>
          <div className="text-right"><dt className="text-muted">Pendente</dt><dd className="font-mono font-semibold tabular-nums">{formatBRL(pendingCents, { symbol: true })}</dd></div>
        </dl>
        <p className="text-[0.74rem] text-muted">{cents <= 0 ? 'Nada neste mês' : `${pct}% pago`}</p>
      </div>
      {top.length > 0 && (
        <div className="mt-auto border-t border-line pt-3">
          <div className="mb-1.5 text-[0.74rem] text-muted">Maiores categorias</div>
          <ul className="grid gap-1 text-[0.84rem]">
            {top.map((c) => (
              <li key={c.category} className="flex justify-between gap-2">
                <span className="truncate">{c.category}</span>
                <span className="font-mono tabular-nums">{formatBRL(c.cents)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
