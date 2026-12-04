import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { InstallmentPlan, Snapshot } from '../../domain/types';
import { nubankCard, seedSnapshot, tvPlan } from '../../domain/fixtures';
import CardPlans from './CardPlans';

const deletePlan = vi.fn(async (_id: string) => {});
vi.mock('../../data/mutations', async () => {
  const { useMutation } = await import('@tanstack/react-query');
  return {
    deletePlan: (id: string) => deletePlan(id),
    useWrite: (fn: (x: unknown) => Promise<unknown>) => useMutation({ mutationFn: fn }),
  };
});

const finished: InstallmentPlan = { ...tvPlan, id: 'plan-old', description: 'SAPATO', totalInstallments: 2, firstDueMonth: '2026-01' };
const other: InstallmentPlan = { ...tvPlan, id: 'plan-c2', cardId: 'c2', description: 'OUTRO CARTAO' };
const snapshot: Snapshot = { ...seedSnapshot, cards: [nubankCard], plans: [tvPlan, finished, other] };

function setup() {
  render(<QueryClientProvider client={new QueryClient()}>
    <CardPlans card={nubankCard} snapshot={snapshot} today="2027-01" /></QueryClientProvider>);
  return userEvent.setup();
}

afterEach(() => deletePlan.mockClear());

test('lists the card\'s ongoing installment purchases with amount and installments left', () => {
  setup();
  const row = screen.getByText('MAGAZINE LUIZA').closest('li')!;
  // 10× 150,00 from Nov/2026 to Ago/2027; from Jan/2027 on, 3/10 to 10/10 are still to come.
  expect(row).toHaveTextContent('10× R$ 150,00');
  expect(row).toHaveTextContent('Nov/2026 a Ago/2027');
  expect(row).toHaveTextContent('faltam 8 de 10');
  expect(screen.queryByText('SAPATO')).not.toBeInTheDocument();
  expect(screen.queryByText('OUTRO CARTAO')).not.toBeInTheDocument();
});

test('"Excluir" asks for confirmation before deleting the plan', async () => {
  const user = setup();
  await user.click(screen.getByRole('button', { name: 'Excluir' }));
  expect(deletePlan).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Confirmar exclusão?' }));
  expect(deletePlan).toHaveBeenCalledWith('plan-tv');
});

test('does not count this month\'s installment as remaining once the invoice already brought it in as a real item', () => {
  // Real case: a 2x Amazon purchase whose last installment arrived in this month's invoice.
  const twoX: InstallmentPlan = { ...tvPlan, id: 'plan-amazon', description: 'AMAZON BR AMAZON',
    totalInstallments: 2, firstDueMonth: '2026-11', installmentCents: 5411 };
  const real = { ...seedSnapshot, cards: [nubankCard], plans: [twoX],
    items: [{ id: 'i1', invoiceId: 'inv-1', date: null, description: 'AMAZON BR AMAZON', amountCents: 5411,
      category: 'Outras', installmentN: 2, installmentTotal: 2, planId: 'plan-amazon', expenseId: null }] };
  render(<QueryClientProvider client={new QueryClient()}>
    <CardPlans card={nubankCard} snapshot={real} today="2026-12" /></QueryClientProvider>);
  const row = screen.getByText('AMAZON BR AMAZON').closest('li')!;
  expect(row).toHaveTextContent('faltam 0 de 2');
});
