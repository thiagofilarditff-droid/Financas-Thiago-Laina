import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Dashboard } from '../../domain/dashboard';
import Kpis from './Kpis';

const dashboard = (kpis: Partial<Dashboard['kpis']> = {}): Dashboard => ({
  month: '2026-12',
  incomes: [{ label: 'Laina', cents: 1307104 }, { label: 'Thiago', cents: 1183524 }, { label: 'Remuneração Ministério da Defesa', cents: 140000 }],
  bars: [], categories: [],
  kpis: {
    incomeCents: 2630628, expensesCents: 995736, expensesPaidCents: 422155,
    cardsCents: 382407, cardsPaidCents: 0, surplusCents: 1634892, surplusPct: 62, ...kpis,
  },
});

function setup(d: Dashboard) {
  render(<MemoryRouter><Kpis dashboard={d} /></MemoryRouter>);
  const block = (title: string) => screen.getByRole('region', { name: title });
  return { block };
}

test('shows the four blocks with their totals', () => {
  const { block } = setup(dashboard());
  expect(block('Receitas (mês)')).toHaveTextContent('R$ 26.306,28');
  expect(block('Receitas (mês)')).toHaveTextContent('Laina 13.071,04');
  expect(block('Despesas (mês)')).toHaveTextContent('R$ 9.957,36');
  expect(block('Despesas (mês)')).toHaveTextContent('R$ 4.221,55 pagos (42%)');
  expect(block('Cartões (mês)')).toHaveTextContent('R$ 3.824,07');
  expect(block('Cartões (mês)')).toHaveTextContent('Nada pago ainda');
  expect(block('Saldo Disponível para Aplicação')).toHaveTextContent('R$ +16.348,92');
  expect(block('Saldo Disponível para Aplicação')).toHaveTextContent('62% da renda');
});

test('"detalhes" takes Receitas to its tab, and Despesas and Cartões to Despesas', () => {
  const { block } = setup(dashboard());
  expect(within(block('Receitas (mês)')).getByRole('link', { name: 'detalhes' })).toHaveAttribute('href', '/receitas');
  expect(within(block('Despesas (mês)')).getByRole('link', { name: 'detalhes' })).toHaveAttribute('href', '/despesas');
  expect(within(block('Cartões (mês)')).getByRole('link', { name: 'detalhes' })).toHaveAttribute('href', '/despesas');
});

test('a negative balance shows in red with a minus sign', () => {
  const { block } = setup(dashboard({ surplusCents: -123400, surplusPct: -5 }));
  const value = within(block('Saldo Disponível para Aplicação')).getByText('R$ -1.234,00');
  expect(value).toHaveClass('text-warn');
});

test('everything paid says so', () => {
  const { block } = setup(dashboard({ cardsPaidCents: 382407 }));
  expect(block('Cartões (mês)')).toHaveTextContent('Tudo pago');
});
