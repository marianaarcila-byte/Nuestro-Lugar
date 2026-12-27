import type { Metadata } from 'next';
import { FinanceView } from '@/components/finance-view';
import { allRows, getViewer } from '@/lib/db';
import { addMonths, today } from '@/lib/format';
import { requireModule } from '@/lib/member';
import { createClient } from '@/lib/supabase/server';
import type { Budget, Debt, DebtPayment, Expense, Income, Share } from '@/lib/types';

export const metadata: Metadata = { title: 'Finanzas' };

export default async function Page({ searchParams }: { searchParams: Promise<{ mes?: string | string[] }> }) {
  const { member } = await requireModule('finanzas');
  const { mes } = await searchParams;
  const month = typeof mes === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(mes) ? mes : today().slice(0, 7);
  const from = `${addMonths(month, -5)}-01`;
  const to = `${addMonths(month, 1)}-01`;
  const db = await createClient();

  const [viewer, expenses, incomes, budgets, debts, payments] = await Promise.all([
    getViewer(member, today()),
    allRows<Expense>((a, b) => db.from('expenses').select('*').gte('spent_on', from).lt('spent_on', to).order('id').range(a, b)),
    allRows<Income>((a, b) => db.from('incomes').select('*').gte('received_on', from).lt('received_on', to).order('id').range(a, b)),
    allRows<Budget>((a, b) => db.from('budgets').select('*').eq('month', `${month}-01`).order('category').range(a, b)),
    allRows<Debt>((a, b) => db.from('debts').select('*').order('id').range(a, b)),
    allRows<DebtPayment>((a, b) => db.from('debt_payments').select('*').order('paid_on', { ascending: false }).order('id').range(a, b)),
  ]);
  const ids = expenses.filter((e) => e.spent_on.startsWith(month)).map((e) => e.id);
  // En grupos, para no pasar el largo máximo de una dirección.
  const groups = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, (i + 1) * 100));
  const shares = (await Promise.all(groups.map((g) => allRows<Share>((a, b) => db.from('expense_shares').select('*').in('expense_id', g).order('expense_id').order('member_id').range(a, b))))).flat();

  return <FinanceView {...{ viewer, month, expenses, incomes, shares, budgets, debts, payments }} />;
}
