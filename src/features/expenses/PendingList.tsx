import { useState } from 'react';
import type { ExpensesView, PayableBill } from '../../domain/expensesView';
import type { Month } from '../../domain/types';
import { formatBRL, parseBRL } from '../../domain/money';
import { monthLabel } from '../../domain/month';
import { setEntry, setInvoicePaid, useWrite } from '../../data/mutations';
import { CheckListIcon } from '../dashboard/icons';

const input = 'w-28 rounded-inner border border-line bg-card px-2 py-0.5 text-right font-mono outline-none focus:border-accent';

function BillRow({ bill, householdId, month, paid }: { bill: PayableBill; householdId: string; month: Month; paid: boolean }) {
  const toggle = useWrite((next: boolean) => (bill.kind === 'card'
    ? setInvoicePaid(bill.invoiceId!, next)
    : setEntry(householdId, bill.refId, month, { paid: next })));
  const amount = useWrite((cents: number) => setEntry(householdId, bill.refId, month, { amountCents: cents }));
  const [editing, setEditing] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  function saveAmount() {
    if (editing === null) return;
    const cents = parseBRL(editing);
    if (cents === null || cents < 0) { setProblem('Valor inválido (ex.: 1.234,56).'); return; }
    setProblem(null);
    if (cents === bill.cents) { setEditing(null); return; }
    amount.mutate(cents, { onSuccess: () => setEditing(null) });
  }

  const error = problem ?? ((toggle.error ?? amount.error) as Error | null)?.message ?? null;
  const label = paid ? `Desmarcar ${bill.label} como paga` : `Marcar ${bill.label} como paga`;
  return (
    <li className="border-b border-line py-2.5 last:border-b-0">
      <div className="grid grid-cols-[22px_52px_minmax(0,1fr)_auto] items-center gap-3">
        <input type="checkbox" aria-label={label} checked={paid} disabled={!bill.canToggle || toggle.isPending}
          title={bill.canToggle ? undefined : 'A fatura deste mês ainda não foi importada'}
          onChange={(e) => toggle.mutate(e.target.checked)}
          className="h-[18px] w-[18px] cursor-pointer accent-[var(--good)] disabled:cursor-not-allowed disabled:opacity-40" />
        <span className="text-[0.78rem] text-muted tabular-nums">{bill.dueDay !== null ? `dia ${String(bill.dueDay).padStart(2, '0')}` : 'sem dia'}</span>
        <div className="min-w-0">
          <div className={`truncate font-semibold ${paid ? 'text-muted line-through' : ''}`}>{bill.label}</div>
          <div className="text-[0.76rem] text-muted">
            {bill.kind === 'card' ? (bill.projected ? 'Fatura do cartão · prevista' : 'Fatura do cartão') : bill.category}
          </div>
        </div>
        {editing !== null ? (
          <div className="flex items-center gap-2">
            <input autoFocus className={input} aria-label={`Valor de ${bill.label} em ${monthLabel(month)}`} value={editing}
              inputMode="decimal" onChange={(e) => setEditing(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') saveAmount(); if (e.key === 'Escape') { setEditing(null); setProblem(null); } }} />
            <button type="button" onClick={saveAmount} disabled={amount.isPending} className="text-sm font-bold text-accent">Salvar</button>
            <button type="button" onClick={() => { setEditing(null); setProblem(null); }} className="text-sm font-bold text-muted">Cancelar</button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className={`font-mono font-semibold tabular-nums ${bill.projected ? 'text-muted' : ''}`}>{formatBRL(bill.cents, { symbol: true })}</span>
            {bill.canEditAmount && !paid && (
              <button type="button" onClick={() => setEditing(formatBRL(bill.cents))} className="text-sm font-bold text-accent"
                aria-label={`Alterar valor de ${bill.label}`} title="Altera só o valor deste mês">Alterar</button>
            )}
          </div>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-warn">{error}</p>}
    </li>
  );
}

/** Bills of the month still to pay: tick to mark as paid, change the amount of this month only. */
export default function PendingList({ view, householdId }: { view: ExpensesView; householdId: string }) {
  const [showPaid, setShowPaid] = useState(false);
  const total = view.pending.reduce((sum, b) => sum + b.cents, 0);
  return (
    <section className="rounded-card border border-line bg-card px-5 py-4">
      <h2 className="mb-1 flex items-center justify-between gap-3 text-[0.95rem] font-semibold">
        <span className="flex items-center gap-2"><span className="text-muted"><CheckListIcon /></span>Despesas pendentes de pagamento</span>
        {view.pending.length > 0 && (
          <span className="font-mono text-[0.9rem] tabular-nums">{formatBRL(total, { symbol: true })}</span>
        )}
      </h2>
      <p className="mb-2 text-[0.78rem] text-muted">Marque quando pagar. "Alterar" muda só o valor de {monthLabel(view.month)}.</p>
      {view.pending.length === 0
        ? <p className="py-2 text-sm text-muted">Nada pendente em {monthLabel(view.month)}.</p>
        : <ul>{view.pending.map((b) => <BillRow key={b.key} bill={b} householdId={householdId} month={view.month} paid={false} />)}</ul>}
      {view.paid.length > 0 && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowPaid(!showPaid)} aria-expanded={showPaid}
            className="text-[0.8rem] font-semibold text-muted hover:text-fg">
            {showPaid ? 'Esconder pagas' : `Ver pagas (${view.paid.length})`}
          </button>
          {showPaid && <ul className="mt-1 opacity-90">{view.paid.map((b) => <BillRow key={b.key} bill={b} householdId={householdId} month={view.month} paid />)}</ul>}
        </div>
      )}
    </section>
  );
}
