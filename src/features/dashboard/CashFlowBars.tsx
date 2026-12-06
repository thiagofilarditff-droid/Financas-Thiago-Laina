import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DashboardBar } from '../../domain/dashboard';
import type { Month } from '../../domain/types';
import { monthLabel } from '../../domain/month';
import { formatBRL } from '../../domain/money';
import { BarsIcon } from './icons';

const INCOME = 'var(--series-income)';
const EXPENSES = 'var(--series-expenses)';
const FUTURE_OPACITY = 0.45;

const short = (m: Month) => monthLabel(m).split('/')[0];
const thousands = (reais: number) => (reais === 0 ? '0' : `${Math.round(reais / 1000)}k`);

/** Round y-axis ticks (in reais) from 0 to just above `max`: about four steps of 1, 2 or 5 × 10ⁿ. */
function ticks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((f) => f * pow).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

const Legend = ({ color, label }: { color: string; label: string }) => (
  <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} />{label}</span>
);

/** Income vs expenses for the last months up to the selected one (future months faded: projected). */
export default function CashFlowBars({ bars, selected }: { bars: DashboardBar[]; selected: Month }) {
  const data = bars.map((b) => ({ ...b, income: b.incomeCents / 100, expenses: b.expensesCents / 100 }));
  const yTicks = ticks(Math.max(...data.map((b) => Math.max(b.income, b.expenses))));
  const empty = bars.every((b) => b.incomeCents === 0 && b.expensesCents === 0);
  return (
    <section className="min-w-0 rounded-card border border-line bg-card px-5 py-4">
      <h2 className="mb-3 flex items-center justify-between gap-3 text-[0.95rem] font-semibold">
        <span className="flex items-center gap-2"><span className="text-muted"><BarsIcon /></span>Fluxo de Caixa Mensal</span>
        <span className="flex gap-4 text-[0.8rem] font-normal text-muted">
          <Legend color={INCOME} label="Receitas" /><Legend color={EXPENSES} label="Despesas" />
        </span>
      </h2>
      {empty ? <p className="text-sm text-muted">Nenhum lançamento nestes meses.</p> : (
        <div className="h-[250px]" role="img"
          aria-label={`Receitas e despesas de ${monthLabel(bars[0].month)} a ${monthLabel(bars[bars.length - 1].month)}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barGap={6} barCategoryGap="28%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="month" interval={0} tickLine={false} axisLine={{ stroke: 'var(--line-2)' }}
                tick={({ x, y, payload }) => (
                  <text x={x} y={Number(y) + 14} textAnchor="middle" fontSize={11} fill="var(--muted)"
                    fontWeight={payload.value === selected ? 700 : 400}>{short(payload.value)}</text>
                )} />
              <YAxis ticks={yTicks} domain={[0, yTicks[yTicks.length - 1]]} tickFormatter={thousands} tickLine={false}
                axisLine={false} width={40} fontSize={11} tick={{ fill: 'var(--muted)' }} />
              <Tooltip cursor={{ fill: 'var(--track)' }} labelFormatter={(m) => monthLabel(String(m))}
                contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--fg)' }}
                formatter={(v, name) => [formatBRL(Math.round(Number(v) * 100), { symbol: true }), name === 'income' ? 'Receitas' : 'Despesas']} />
              <Bar dataKey="income" fill={INCOME} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {data.map((b) => <Cell key={b.month} fillOpacity={b.future ? FUTURE_OPACITY : 1} />)}
              </Bar>
              <Bar dataKey="expenses" fill={EXPENSES} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {data.map((b) => <Cell key={b.month} fillOpacity={b.future ? FUTURE_OPACITY : 1} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
