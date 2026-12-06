import { useSearchParams } from 'react-router-dom';
import type { Month } from '../../domain/types';
import { buildDashboard } from '../../domain/dashboard';
import { addMonths, compareMonth, currentMonth, monthName } from '../../domain/month';
import { useSnapshot } from '../../data/snapshot';
import Kpis from './Kpis';
import CashFlowBars from './CashFlowBars';
import CategoryDonut from './CategoryDonut';
import { CalendarIcon } from './icons';

const MONTH_PARAM = /^\d{4}-(0[1-9]|1[0-2])$/;
const fullLabel = (m: Month) => `${monthName(m)}/${m.slice(0, 4)}`;

/** Two years back to one year ahead of today, plus the selected month if it falls outside. */
function monthOptions(selected: Month): Month[] {
  const today = currentMonth();
  const list = Array.from({ length: 37 }, (_, i) => addMonths(today, i - 24));
  if (!list.includes(selected)) list.push(selected);
  return list.sort(compareMonth).reverse();
}

export default function DashboardPage() {
  const { data: snapshot, isLoading, error } = useSnapshot();
  const [params, setParams] = useSearchParams();
  const raw = params.get('mes') ?? '';
  const month: Month = MONTH_PARAM.test(raw) ? raw : currentMonth();

  if (isLoading) return <p className="text-muted">Carregando…</p>;
  if (error || !snapshot) return <p role="alert" className="font-semibold text-warn">Não consegui carregar os dados.</p>;

  const d = buildDashboard(snapshot, month);
  return (
    <div className="grid content-start gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[1.4rem] font-bold">Painel</h1>
        <label className="flex items-center gap-2 rounded-inner border border-line bg-card px-3 py-1.5 text-sm font-medium">
          <span className="text-muted"><CalendarIcon /></span>
          <span className="sr-only">Mês</span>
          <select value={month} onChange={(e) => setParams({ mes: e.target.value })}
            className="cursor-pointer bg-transparent font-medium outline-none">
            {monthOptions(month).map((m) => <option key={m} value={m}>{fullLabel(m)}</option>)}
          </select>
        </label>
      </div>
      <Kpis dashboard={d} />
      <div className="grid grid-cols-[1.45fr_1fr] gap-3.5">
        <CashFlowBars bars={d.bars} selected={month} />
        <CategoryDonut categories={d.categories} />
      </div>
    </div>
  );
}
