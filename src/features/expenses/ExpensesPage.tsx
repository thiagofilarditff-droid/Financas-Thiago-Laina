import { useRef, useState } from 'react';
import { currentMonth } from '../../domain/month';
import { buildExpensesView } from '../../domain/expensesView';
import type { Expense, Month } from '../../domain/types';
import { useSnapshot } from '../../data/snapshot';
import { useHouseholdId } from '../../data/auth';
import { addCategory, upsertExpense, useWrite } from '../../data/mutations';
import MonthPicker from '../../ui/MonthPicker';
import { PlusIcon } from '../dashboard/icons';
import ExpenseForm, { type ExpenseDraft } from './ExpenseForm';
import CategoryEvolution from './CategoryEvolution';
import MonthTotal from './MonthTotal';
import PendingList from './PendingList';
import CategoryList from './CategoryList';
import PayrollList from './PayrollList';

export default function ExpensesPage() {
  const householdId = useHouseholdId();
  const { data: snapshot, isLoading, error } = useSnapshot();
  const [month, setMonth] = useState<Month>(currentMonth());
  const [editing, setEditing] = useState<Expense | 'new' | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const save = useWrite((e: ExpenseDraft) => upsertExpense(householdId, e));
  const newCategory = useWrite((name: string) => addCategory(householdId, name));

  if (isLoading) return <p className="text-muted">Carregando…</p>;
  if (error || !snapshot) return <p role="alert" className="font-semibold text-warn">Não consegui carregar os dados.</p>;

  const view = buildExpensesView(snapshot, month);
  const open = (e: Expense | 'new') => {
    save.reset();
    setEditing(e);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <div className="grid content-start gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[1.4rem] font-bold">Despesas</h1>
        <MonthPicker value={month} onChange={setMonth} />
      </div>
      <div ref={formRef} className="scroll-mt-4">
        {editing ? (
          <section className="rounded-card border border-line bg-card px-5 py-4">
            <h2 className="mb-3 text-[0.95rem] font-semibold">{editing === 'new' ? 'Cadastrar despesa' : `Editar ${editing.name}`}</h2>
            <ExpenseForm
              key={editing === 'new' ? 'new' : editing.id}
              categories={snapshot.categories}
              cards={snapshot.cards.filter((c) => editing !== 'new' && editing.cardId === c.id)}
              people={snapshot.people}
              month={month}
              initial={editing === 'new' ? null : editing}
              busy={save.isPending}
              error={save.error ? (save.error as Error).message : null}
              onCancel={() => { save.reset(); setEditing(null); }}
              onCreateCategory={(name) => newCategory.mutateAsync(name)}
              onSubmit={(e) => save.mutate(e, { onSuccess: () => setEditing(null) })}
            />
          </section>
        ) : (
          <button type="button" onClick={() => open('new')}
            className="inline-flex items-center gap-2 rounded-inner bg-accent px-4 py-2 text-sm font-bold text-white hover:opacity-90">
            <PlusIcon />Cadastrar despesa
          </button>
        )}
      </div>
      <div className="grid grid-cols-[1.6fr_1fr] gap-3.5">
        <CategoryEvolution view={view} />
        <MonthTotal view={view} />
      </div>
      <PendingList view={view} householdId={householdId} />
      <CategoryList view={view} snapshot={snapshot} onEdit={open} />
      <PayrollList view={view} />
    </div>
  );
}
