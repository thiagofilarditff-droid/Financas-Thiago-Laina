import { NavLink } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

const items = [
  { to: '/', label: 'Painel', end: true },
  { to: '/mes-a-mes', label: 'Mês a mês' },
  { to: '/receitas', label: 'Receitas e contracheques' },
  { to: '/despesas', label: 'Despesas' },
  { to: '/cartoes', label: 'Cartões' },
];

export default function Sidebar() {
  return (
    <aside className="flex w-64 shrink-0 flex-col gap-6 border-r border-line bg-nav p-5">
      <div>
        <div className="font-mono text-lg font-bold text-accent">Orçamento da Casa</div>
        <div className="text-sm text-muted">Thiago &amp; Laina</div>
      </div>
      <nav className="flex flex-col gap-1">
        {items.map(({ to, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `rounded-inner px-3 py-2 text-sm font-semibold ${
                isActive ? 'bg-nav-on text-fg' : 'text-muted hover:text-fg'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto">
        <ThemeToggle />
      </div>
    </aside>
  );
}
