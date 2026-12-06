import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Dashboard } from '../../domain/dashboard';
import type { Cents } from '../../domain/types';
import { formatBRL } from '../../domain/money';
import { CardIcon, TrendDownIcon, TrendUpIcon, WalletIcon } from './icons';

function Block({ title, icon, details, children }: {
  title: string; icon: ReactNode; details?: string; children: ReactNode;
}) {
  const id = `kpi-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2 rounded-card border border-line bg-card px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className={`flex min-w-0 items-center gap-2 text-[0.92rem] font-semibold ${details ? 'whitespace-nowrap' : ''}`}>
          <span className="shrink-0 text-muted">{icon}</span><span className={details ? 'truncate' : ''}>{title}</span>
        </h2>
        {details && (
          <Link to={details} className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[0.7rem] font-semibold text-muted hover:border-accent hover:text-accent">
            detalhes
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const Amount = ({ cents }: { cents: Cents }) => (
  <div className="font-mono text-[1.45rem] font-bold leading-tight whitespace-nowrap tabular-nums">{formatBRL(cents, { symbol: true })}</div>
);

/** How much of `total` is already paid: a thin bar plus a line of text. */
function Paid({ paid, total }: { paid: Cents; total: Cents }) {
  const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
  const text = total <= 0 ? 'Nada neste mês' : paid >= total ? 'Tudo pago' : paid <= 0 ? 'Nada pago ainda'
    : `${formatBRL(paid, { symbol: true })} pagos (${pct}%)`;
  return (
    <div className="mt-auto grid gap-1">
      <div className="h-1.5 overflow-hidden rounded-full bg-track" aria-hidden>
        <div className="h-full rounded-full bg-good" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
      </div>
      <div className="text-right text-[0.74rem] text-muted">{text}</div>
    </div>
  );
}

export default function Kpis({ dashboard: d }: { dashboard: Dashboard }) {
  const k = d.kpis;
  const positive = k.surplusCents >= 0;
  return (
    <div className="grid grid-cols-[1fr_1fr_1fr_1.12fr] gap-3.5">
      <Block title="Receitas (mês)" icon={<WalletIcon />} details="/receitas">
        <Amount cents={k.incomeCents} />
        <div className="mt-auto text-[0.74rem] text-muted">
          {d.incomes.length ? d.incomes.map((i) => `${i.label} ${formatBRL(i.cents)}`).join(' · ') : 'Nenhuma receita neste mês'}
        </div>
      </Block>
      <Block title="Despesas (mês)" icon={<TrendDownIcon />} details="/despesas">
        <Amount cents={k.expensesCents} />
        <Paid paid={k.expensesPaidCents} total={k.expensesCents} />
      </Block>
      <Block title="Cartões (mês)" icon={<CardIcon />} details="/despesas">
        <Amount cents={k.cardsCents} />
        <Paid paid={k.cardsPaidCents} total={k.cardsCents} />
      </Block>
      <Block title="Saldo Disponível para Aplicação" icon={<WalletIcon />}>
        <div className="flex items-center justify-between gap-3">
          <div className={`font-mono text-[1.75rem] font-bold leading-tight whitespace-nowrap tabular-nums ${positive ? 'text-good' : 'text-warn'}`}>
            R$ {positive ? '+' : '-'}{formatBRL(Math.abs(k.surplusCents))}
          </div>
          <span className={positive ? 'text-good' : 'text-warn'}>
            {positive ? <TrendUpIcon size={28} /> : <TrendDownIcon size={28} />}
          </span>
        </div>
        <div className="mt-auto text-[0.74rem] text-muted">
          Receitas menos despesas do mês · {k.surplusPct}% da renda
        </div>
      </Block>
    </div>
  );
}
