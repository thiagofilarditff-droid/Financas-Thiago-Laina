import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import ExpenseForm from './ExpenseForm';

const props = {
  categories: ['Moradia', 'Saúde'],
  cards: [{ id: 'c1', name: 'Nubank' }],
  people: [{ id: 'p-thiago', name: 'Thiago' }, { id: 'p-laina', name: 'Laina' }],
  month: '2026-11' as const,
  initial: null,
  busy: false,
  error: null,
  onCancel: () => {},
  onCreateCategory: async () => {},
};

test('a new expense is paid by Pix/boleto or payroll deduction; no card option', () => {
  render(<ExpenseForm {...props} onSubmit={() => {}} />);
  const sel = screen.getByLabelText('Meio de pagamento');
  expect(sel).toHaveTextContent('Pix / boleto');
  expect(sel).toHaveTextContent('Desconto em folha');
  expect(screen.queryByRole('option', { name: 'Cartão' })).not.toBeInTheDocument();
});

test('payroll deduction asks for the payslip owner', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<ExpenseForm {...props} onSubmit={onSubmit} />);
  expect(screen.queryByLabelText('De qual contracheque')).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Meio de pagamento'), 'payroll');
  const sel = screen.getByLabelText('De qual contracheque');
  expect(sel).toHaveTextContent('Thiago');
  expect(sel).toHaveTextContent('Laina');
  await user.type(screen.getByLabelText('Nome'), 'Plano');
  await user.selectOptions(screen.getByLabelText('Categoria'), 'Saúde');
  await user.type(screen.getByLabelText('Valor'), '100,00');
  await user.selectOptions(sel, 'p-laina');
  await user.click(screen.getByRole('button', { name: 'Salvar despesa' }));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ payrollDeducted: true, personId: 'p-laina', paymentMethod: 'cash' }));
});

test('an expense already on a card keeps its card when edited', () => {
  const initial = {
    id: 'e1', name: 'Netflix', category: 'Saúde', isFixed: true, defaultCents: 5590, dueDay: null, payrollDeducted: false,
    personId: null, paymentMethod: 'card' as const, cardId: 'c1', startMonth: '2026-01', endMonth: null, notes: null,
  };
  render(<ExpenseForm {...props} initial={initial} onSubmit={() => {}} />);
  expect(screen.getByLabelText('Meio de pagamento')).toHaveValue('card');
  expect(screen.getByLabelText('Cartão')).toHaveValue('c1');
});

test('submitting parses "1.000,00" into 100000 cents', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<ExpenseForm {...props} onSubmit={onSubmit} />);
  await user.type(screen.getByLabelText('Nome'), 'Aluguel');
  await user.selectOptions(screen.getByLabelText('Categoria'), 'Moradia');
  await user.type(screen.getByLabelText('Valor'), '1.000,00');
  await user.click(screen.getByRole('button', { name: 'Salvar despesa' }));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Aluguel', category: 'Moradia', defaultCents: 100000, paymentMethod: 'cash',
    payrollDeducted: false, personId: null, cardId: null, isFixed: true, startMonth: '2026-11',
  }));
});
