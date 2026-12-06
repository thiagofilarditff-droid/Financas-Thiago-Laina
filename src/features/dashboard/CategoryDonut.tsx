import { Cell, Pie, PieChart } from 'recharts';
import type { Cents } from '../../domain/types';
import { formatBRL } from '../../domain/money';
import { ShapesIcon } from './icons';

/** The --cat-N tokens of styles.css (slot from the category's own identity, see `categoryColorIndex`);
 *  -1 is the un-itemized part of an invoice, drawn in a plain line color. */
const color = (colorIndex: number) => (colorIndex < 0 ? 'var(--line-2)' : `var(--cat-${colorIndex + 1})`);

const thousands = (c: Cents) => `${(c / 100000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil`;

export default function CategoryDonut({ categories }: { categories: { category: string; cents: Cents; colorIndex: number }[] }) {
  const total = categories.reduce((sum, c) => sum + c.cents, 0);
  const pct = (c: Cents) => `${Math.round((c / total) * 100)}%`;
  return (
    <section className="min-w-0 rounded-card border border-line bg-card px-5 py-4">
      <h2 className="mb-3 flex items-center gap-2 text-[0.95rem] font-semibold">
        <span className="text-muted"><ShapesIcon /></span>Despesas por Categoria
      </h2>
      {categories.length === 0 ? <p className="text-sm text-muted">Nenhuma despesa neste mês.</p> : (
        <div className="grid grid-cols-[164px_1fr] items-center gap-4">
          <div className="relative h-[164px] w-[164px]" role="img"
            aria-label={`Despesas por categoria: ${categories.map((c) => `${c.category} ${pct(c.cents)}`).join(', ')}`}>
            <PieChart width={164} height={164}>
              {/* 2px gap in the card's own color between segments. */}
              <Pie data={categories} dataKey="cents" nameKey="category" cx="50%" cy="50%" innerRadius={48} outerRadius={78}
                startAngle={90} endAngle={-270} stroke="var(--card)" strokeWidth={2} isAnimationActive={false}>
                {categories.map((c) => <Cell key={c.category} fill={color(c.colorIndex)} />)}
              </Pie>
            </PieChart>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <span className="text-[10px] text-muted">total</span>
              <span className="font-mono text-[14px] font-bold">{thousands(total)}</span>
            </div>
          </div>
          <ul className="grid gap-2 text-[0.86rem]">
            {categories.map((c) => (
              <li key={c.category} className="grid grid-cols-[12px_minmax(0,1fr)_auto_auto] items-center gap-x-2">
                <i className="h-3 w-3 rounded-full" style={{ background: color(c.colorIndex) }} />
                <span className="leading-tight">{c.category}</span>
                <b className="font-semibold tabular-nums">{pct(c.cents)}</b>
                <span className="w-[68px] text-right text-[0.76rem] tabular-nums text-muted">{formatBRL(c.cents)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
