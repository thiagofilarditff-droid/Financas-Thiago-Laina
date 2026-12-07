import { useState } from 'react';
import type { CategoryGroup, ExpensesView } from '../../domain/expensesView';
import type { Expense, Month, Snapshot } from '../../domain/types';
import { addMonths, compareMonth, monthLabel } from '../../domain/month';
import { formatBRL } from '../../domain/money';
import { deleteExpense, endExpense, useWrite } from '../../data/mutations';
import { categoryColor } from '../../ui/categoryColor';
import { ChevronIcon, ShapesIcon } from '../dashboard/icons';

const badge = 'rounded-full bg-accent-soft px-2 py-0.5 text-[0.7rem] font-bold text-accent';

function ExpenseRow({ expense, cents, paid, snapshot, month, onEdit }: {
  expense: Expense; cents: number; paid: boolean; snapshot: Snapshot; month: Month; onEdit(): void;
}) {
  const end = useWrite(() => endExpense(expense.id, addMonths(month, -1)));
  const del = useWrite(() => deleteExpense(expense.id));
  const [confirm, setConfirm] = useState<'end' | 'delete' | null>(null);
  const hasEntries = snapshot.entries.some((e) => e.expenseId === expense.id);
  const canEnd = compareMonth(addMonths(month, -1), expense.startMonth) >= 0;
  const card = snapshot.cards.find((c) => c.id === expense.cardId);
  const error = (end.error ?? del.error) as Error | null;

  return (
    <li className="border-b border-line py-2.5 last:border-b-0">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-semibold">
            {expense.name}
            {expense.isFixed ? <span className={badge}>Fixa</span> : <span className={badge}>Avulsa</span>}
            {expense.payrollDeducted && <span className={badge}>Desconto em folha</span>}
            {card && <span className={badge}>Cartão {card.name}</span>}
            {paid && !expense.payrollDeducted && <span className="rounded-full bg-track px-2 py-0.5 text-[0.7rem] font-bold text-good">Paga</span>}
          </div>
          <div className="text-[0.78rem] text-muted">
            {expense.dueDay !== null && <>vence dia {expense.dueDay} · </>}desde {monthLabel(expense.startMonth)}
            {expense.endMonth && <> · até {monthLabel(expense.endMonth)}</>}
          </div>
        </div>
        <div className="font-mono font-semibold whitespace-nowrap tabular-nums">{formatBRL(cents, { symbol: true })}</div>
      </div>
      <div className="mt-1 flex items-center justify-end gap-3 text-[0.82rem]">
        <button type="button" onClick={onEdit} className="font-bold text-accent">Editar</button>
        {confirm ? (
          <>
            <button type="button" className="font-bold text-warn"
              onClick={() => (confirm === 'end' ? end : del).mutate(undefined, { onSuccess: () => setConfirm(null) })}>
              {confirm === 'end' ? 'Confirmar encerramento?' : 'Confirmar exclusão?'}
            </button>
            <button type="button" onClick={() => setConfirm(null)} className="font-bold text-muted">Cancelar</button>
          </>
        ) : (
          <>
            <button type="button" disabled={!canEnd} onClick={() => setConfirm('end')} className="font-bold text-warn disabled:opacity-40"
              title={`Encerra a despesa antes de ${monthLabel(month)}; meses anteriores não mudam`}>Encerrar</button>
            {!hasEntries && <button type="button" onClick={() => setConfirm('delete')} className="font-bold text-warn">Excluir</button>}
          </>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-warn">{error.message}</p>}
    </li>
  );
}

const purchasesText = (n: number | null) =>
  n === null ? 'fatura prevista' : n === 0 ? 'sem compras detalhadas' : n === 1 ? '1 compra' : `${n} compras`;

function Group({ group, total, snapshot, month, onEdit }: {
  group: CategoryGroup; total: number; snapshot: Snapshot; month: Month; onEdit(e: Expense): void;
}) {
  const [open, setOpen] = useState(false);
  const pct = total > 0 ? Math.round((group.cents / total) * 100) : 0;
  const items = group.expenses.length + group.cards.length;
  return (
    <li className="border-b border-line last:border-b-0">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="grid w-full grid-cols-[16px_12px_minmax(0,1fr)_auto_auto] items-center gap-3 py-3 text-left hover:text-accent">
        <span className="text-muted"><ChevronIcon open={open} /></span>
        <i className="h-3 w-3 rounded-full" style={{ background: categoryColor(group.colorIndex) }} />
        <span className="min-w-0">
          <span className="font-semibold">{group.category}</span>
          <span className="ml-2 text-[0.78rem] text-muted">{items === 1 ? '1 item' : `${items} itens`}</span>
        </span>
        <span className="text-[0.78rem] text-muted tabular-nums">{pct}%</span>
        <span className="w-[120px] text-right font-mono font-semibold tabular-nums">{formatBRL(group.cents, { symbol: true })}</span>
      </button>
      {open && (
        <div className="mb-3 ml-7 rounded-inner border border-line px-4 py-1">
          <ul>
            {group.expenses.map((e) => (
              <ExpenseRow key={e.expense.id} expense={e.expense} cents={e.cents} paid={e.paid} snapshot={snapshot} month={month}
                onEdit={() => onEdit(e.expense)} />
            ))}
            {group.cards.map((c) => (
              <li key={c.cardId} className="flex items-center justify-between gap-4 border-b border-line py-2.5 last:border-b-0">
                <div>
                  <div className="font-semibold">{c.name} <span className="font-normal text-muted">· {purchasesText(c.purchases)}</span></div>
                  <div className="text-[0.78rem] text-muted">Compras no cartão · detalhes em Cartões</div>
                </div>
                <div className="font-mono font-semibold whitespace-nowrap tabular-nums">{formatBRL(c.cents, { symbol: true })}</div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** Every category of the month; opening one lists its expenses and one line per card. */
export default function CategoryList({ view, snapshot, onEdit }: { view: ExpensesView; snapshot: Snapshot; onEdit(e: Expense): void }) {
  return (
    <section className="rounded-card border border-line bg-card px-5 py-4">
      <h2 className="mb-1 flex items-center gap-2 text-[0.95rem] font-semibold">
        <span className="text-muted"><ShapesIcon /></span>Despesas por categoria
      </h2>
      {view.categories.length === 0
        ? <p className="py-2 text-sm text-muted">Nenhuma despesa em {monthLabel(view.month)}.</p>
        : (
          <ul>
            {view.categories.map((g) => (
              <Group key={g.category} group={g} total={view.totals.cents} snapshot={snapshot} month={view.month} onEdit={onEdit} />
            ))}
          </ul>
        )}
    </section>
  );
}
