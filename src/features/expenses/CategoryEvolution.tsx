import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ExpensesView } from '../../domain/expensesView';
import type { Month } from '../../domain/types';
import { monthLabel } from '../../domain/month';
import { formatBRL } from '../../domain/money';
import { categoryColor } from '../../ui/categoryColor';
import { BarsIcon } from '../dashboard/icons';

const FUTURE_OPACITY = 0.45;
const short = (m: Month) => monthLabel(m).split('/')[0];
const thousands = (reais: number) => (reais === 0 ? '0' : `${Math.round(reais / 1000)}k`);

function ticks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((f) => f * pow).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** Spending of the last months stacked by category (future months faded: projected). */
export default function CategoryEvolution({ view }: { view: ExpensesView }) {
  const { evolution, evolutionLegend: legend } = view;
  const data = evolution.map((e) => ({
    month: e.month, future: e.future,
    total: e.categories.reduce((sum, c) => sum + c.cents, 0) / 100,
    ...Object.fromEntries(e.categories.map((c) => [c.category, c.cents / 100])),
  }));
  const yTicks = ticks(Math.max(...data.map((d) => d.total)));
  const empty = data.every((d) => d.total === 0);
  return (
    <section className="min-w-0 rounded-card border border-line bg-card px-5 py-4">
      <h2 className="mb-3 flex items-center gap-2 text-[0.95rem] font-semibold">
        <span className="text-muted"><BarsIcon /></span>Evolução das despesas por categoria
        <span className="font-normal text-muted">· últimos 6 meses</span>
      </h2>
      {empty ? <p className="text-sm text-muted">Nenhuma despesa nestes meses.</p> : (
        <>
          <div className="h-[230px]" role="img"
            aria-label={`Despesas por categoria de ${monthLabel(evolution[0].month)} a ${monthLabel(view.month)}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barCategoryGap="30%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="month" interval={0} tickLine={false} axisLine={{ stroke: 'var(--line-2)' }}
                  tick={({ x, y, payload }) => (
                    <text x={x} y={Number(y) + 14} textAnchor="middle" fontSize={11} fill="var(--muted)"
                      fontWeight={payload.value === view.month ? 700 : 400}>{short(payload.value)}</text>
                  )} />
                <YAxis ticks={yTicks} domain={[0, yTicks[yTicks.length - 1]]} tickFormatter={thousands} tickLine={false}
                  axisLine={false} width={40} fontSize={11} tick={{ fill: 'var(--muted)' }} />
                <Tooltip cursor={{ fill: 'var(--track)' }} labelFormatter={(m) => monthLabel(String(m))}
                  contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--fg)', fontSize: 12 }}
                  itemSorter={(i) => -Number(i.value)}
                  formatter={(v, name) => [formatBRL(Math.round(Number(v) * 100), { symbol: true }), name]} />
                {legend.map((c) => (
                  // A 1px stroke in the card's color leaves a thin gap between stacked segments.
                  <Bar key={c.category} dataKey={c.category} stackId="m" fill={categoryColor(c.colorIndex)}
                    stroke="var(--card)" strokeWidth={1} isAnimationActive={false}>
                    {data.map((d) => <Cell key={d.month} fillOpacity={d.future ? FUTURE_OPACITY : 1} />)}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.78rem] text-muted">
            {legend.map((c) => (
              <li key={c.category} className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: categoryColor(c.colorIndex) }} />{c.category}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
