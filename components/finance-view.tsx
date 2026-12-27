'use client';

import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { deleteExpense, saveExpense } from '@/app/data-actions';
import type { Viewer } from '@/lib/db';
import { CATEGORIES } from '@/lib/entities';
import { balance, firstShare, METHODS } from '@/lib/finance';
import { addMonths, formatCOP, formatDay, formatMonth, parseMoney } from '@/lib/format';
import type { Budget, Debt, DebtPayment, Expense, Income, Share, SplitMethod } from '@/lib/types';
import { Bar, DetailActions, Empty, Item, Labeled, PageHead, RecordForm, Section, Tabs, useRecords, type Row } from './records';
import { Modal } from './ui';

type Props = {
  viewer: Viewer;
  month: string;
  /** Últimos seis meses hasta `month`. */
  expenses: Expense[];
  incomes: Income[];
  shares: Share[];
  budgets: Budget[];
  debts: Debt[];
  payments: DebtPayment[];
};
const TABS = [['movimientos', 'Movimientos'], ['deudas', 'Deudas entre nosotros'], ['presupuestos', 'Presupuestos'], ['estadisticas', 'Estadísticas']] as const;
const sum = (list: { amount: number }[]) => list.reduce((total, x) => total + x.amount, 0);
/** Validados para distinguirse también con daltonismo; siempre van con su nombre al lado. */
const COLORS = { ingresos: '#4a7ab8', gastos: '#c9783c' };
const PEOPLE_COLORS = ['#c2607a', '#4a7ab8'];

export function FinanceView({ viewer, month, expenses, incomes, shares, budgets, debts, payments }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('movimientos');
  const [expense, setExpense] = useState<{ mode: 'create' } | { mode: 'view' | 'edit'; id: string } | null>(null);
  const name = (id: string) => viewer.people.find((p) => p.id === id)?.name ?? '';
  const [first, second] = viewer.people;
  const inMonth = (day: string, m = month) => day.startsWith(m);
  const spent = expenses.filter((e) => inMonth(e.spent_on));
  const earned = incomes.filter((i) => inMonth(i.received_on));
  const owed = first ? balance(spent, shares, first.id) : 0;

  const records = useRecords({
    viewer,
    data: { incomes: incomes as Row[], budgets: budgets as Row[], debts: debts as Row[], debt_payments: payments as Row[] },
    extra: (entityName, row) => {
      if (entityName !== 'debts') return null;
      const list = payments.filter((p) => p.debt_id === row.id);
      return (
        <div className="grid gap-2">
          <p className="text-sm font-bold">Abonos</p>
          {list.map((p) => (
            <Item key={p.id} title={formatCOP(p.amount)} lines={[formatDay(p.paid_on)]} onOpen={() => records.view('debt_payments', p.id)} />
          ))}
          {list.length === 0 && <Empty>Todavía no hay abonos.</Empty>}
        </div>
      );
    },
  });

  const movements = [
    ...spent.map((e) => ({ kind: 'gasto' as const, day: e.spent_on, row: e })),
    ...earned.map((i) => ({ kind: 'ingreso' as const, day: i.received_on, row: i })),
  ].sort((a, b) => b.day.localeCompare(a.day));
  const open = expense && expense.mode !== 'create' ? expenses.find((e) => e.id === expense.id) : undefined;

  return (
    <div className="grid gap-5 sm:gap-6">
      <PageHead title="Finanzas" subtitle="Quién pagó, cómo se divide y cuánto queda.">
        <div className="flex flex-wrap gap-2">
          <button className="nl-btn-soft" onClick={() => records.create('incomes')}>
            <Plus size={16} aria-hidden /> Ingreso
          </button>
          <button className="nl-btn-primary" onClick={() => setExpense({ mode: 'create' })}>
            <Plus size={16} aria-hidden /> Gasto
          </button>
        </div>
      </PageHead>

      <Tabs label="Secciones de Finanzas" tabs={TABS} value={tab} onChange={setTab} />

      {tab !== 'deudas' && (
        <nav aria-label="Mes" className="flex items-center gap-1">
          <Link href={`/finanzas?mes=${addMonths(month, -1)}`} scroll={false} className="icon-button" aria-label="Mes anterior">
            <ChevronLeft size={18} aria-hidden />
          </Link>
          <p className="min-w-44 text-center font-semibold first-letter:uppercase">{formatMonth(month)}</p>
          <Link href={`/finanzas?mes=${addMonths(month, 1)}`} scroll={false} className="icon-button" aria-label="Mes siguiente">
            <ChevronRight size={18} aria-hidden />
          </Link>
        </nav>
      )}

      {tab === 'movimientos' && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Ingresos" value={formatCOP(sum(earned))} />
            <Stat label="Gastos" value={formatCOP(sum(spent))} />
            <Stat
              label="Por los gastos de este mes"
              value={owed === 0 || !first || !second ? 'Están a mano' : `${owed > 0 ? second.name : first.name} le debe ${formatCOP(Math.abs(owed))} a ${owed > 0 ? first.name : second.name}`}
            />
          </div>
          <div className="grid gap-3">
            {movements.map(({ kind, row }) =>
              kind === 'gasto' ? (
                <Item key={row.id} card title={row.title} lines={[[row.category, `Pagó ${name(row.paid_by)}`, METHODS[row.method], formatDay(row.spent_on)].filter(Boolean).join(' · ')]} onOpen={() => setExpense({ mode: 'view', id: row.id })}>
                  <span className="shrink-0 font-bold tabular-nums">−{formatCOP(row.amount)}</span>
                </Item>
              ) : (
                <Item key={row.id} card title={row.notes || 'Ingreso'} lines={[[name(row.member_id), formatDay(row.received_on)].join(' · ')]} onOpen={() => records.view('incomes', row.id)}>
                  <span className="shrink-0 font-bold text-emerald-800 tabular-nums">+{formatCOP(row.amount)}</span>
                </Item>
              ),
            )}
            {movements.length === 0 && (
              <div className="nl-card p-5">
                <Empty>No hay movimientos en este mes.</Empty>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'deudas' && (
        <Section
          title="Préstamos entre los dos"
          action={
            <button className="nl-link" onClick={() => records.create('debts')}>
              <Plus size={15} aria-hidden /> Registrar deuda
            </button>
          }
        >
          {debts.map((d) => {
            const paid = sum(payments.filter((p) => p.debt_id === d.id));
            const left = d.amount - paid;
            return (
              <div key={d.id} className="nl-inset grid gap-3">
                <button className="min-h-11 text-left" onClick={() => records.view('debts', d.id)}>
                  <span className="block text-sm font-semibold">{d.reason || 'Deuda'}</span>
                  <span className="text-xs text-muted">
                    {name(d.debtor_id)} le debe a {name(d.creditor_id)}
                  </span>
                </button>
                <Bar percent={(paid / d.amount) * 100} />
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <p className="text-muted tabular-nums">
                    Abonado {formatCOP(paid)} de {formatCOP(d.amount)}
                  </p>
                  {left > 0 ? (
                    <button className="nl-btn-soft" onClick={() => records.create('debt_payments', { debt_id: d.id, amount: String(left) })}>
                      Abonar (faltan {formatCOP(left)})
                    </button>
                  ) : (
                    <span className="badge badge-good">Pagada</span>
                  )}
                </div>
              </div>
            );
          })}
          {debts.length === 0 && <Empty>No hay deudas. Aquí van los préstamos aparte de los gastos compartidos.</Empty>}
        </Section>
      )}

      {tab === 'presupuestos' && (
        <Section
          title="Tope por categoría"
          action={
            <button className="nl-link" onClick={() => records.create('budgets', { month: `${month}-01` })}>
              <Plus size={15} aria-hidden /> Agregar
            </button>
          }
        >
          <div className="grid gap-3 md:grid-cols-2">
            {budgets
              .filter((b) => inMonth(b.month))
              .map((b) => {
                const used = sum(spent.filter((e) => e.category === b.category));
                const left = b.amount - used;
                return (
                  <button key={b.id} className="nl-inset nl-inset-link grid gap-2.5 text-left" onClick={() => records.view('budgets', b.id)}>
                    <span className="flex justify-between gap-2 text-sm font-semibold">
                      {b.category}
                      <span className={left < 0 ? 'text-danger' : ''}>{left < 0 ? `Se pasaron por ${formatCOP(-left)}` : `Quedan ${formatCOP(left)}`}</span>
                    </span>
                    <Bar percent={(used / b.amount) * 100} color={left < 0 ? 'var(--color-danger)' : undefined} />
                    <span className="text-xs text-muted tabular-nums">
                      {formatCOP(used)} de {formatCOP(b.amount)}
                    </span>
                  </button>
                );
              })}
          </div>
          {!budgets.some((b) => inMonth(b.month)) && <Empty>No hay presupuestos para este mes.</Empty>}
        </Section>
      )}

      {tab === 'estadisticas' && <Stats {...{ viewer, month, expenses, incomes, spent }} />}

      {records.window}
      {expense?.mode === 'create' && (
        <Modal title="Registrar gasto" onClose={() => setExpense(null)}>
          <ExpenseForm viewer={viewer} shares={shares} onClose={() => setExpense(null)} />
        </Modal>
      )}
      {expense && open && (
        <Modal title={expense.mode === 'edit' ? 'Editar gasto' : open.title} onClose={() => setExpense(null)}>
          {expense.mode === 'edit' ? (
            <ExpenseForm viewer={viewer} shares={shares} expense={open} onClose={() => setExpense(null)} />
          ) : (
            <div className="grid gap-4">
              <p className="text-2xl font-bold tabular-nums">{formatCOP(open.amount)}</p>
              <p className="text-sm text-muted">
                {[open.category, `Pagó ${name(open.paid_by)}`, formatDay(open.spent_on)].filter(Boolean).join(' · ')}
              </p>
              <div className="nl-inset grid gap-1 text-sm">
                <p className="text-xs text-muted">{METHODS[open.method]}</p>
                {viewer.people.map((p) => (
                  <p key={p.id} className="flex justify-between">
                    <span>Parte de {p.name}</span>
                    <strong className="tabular-nums">{formatCOP(shares.find((s) => s.expense_id === open.id && s.member_id === p.id)?.amount ?? 0)}</strong>
                  </p>
                ))}
              </div>
              {open.notes && <p className="nl-inset text-sm break-words whitespace-pre-line">{open.notes}</p>}
              <DetailActions onDelete={() => deleteExpense(open.id)} onEdit={() => setExpense({ mode: 'edit', id: open.id })} onDeleted={() => setExpense(null)} />
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="nl-card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-bold tabular-nums">{value}</p>
    </div>
  );
}

function ExpenseForm({ viewer, shares, expense, onClose }: { viewer: Viewer; shares: Share[]; expense?: Expense; onClose: () => void }) {
  const [first, second] = viewer.people;
  const mine = expense && shares.find((s) => s.expense_id === expense.id && s.member_id === first?.id)?.amount;
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [method, setMethod] = useState<SplitMethod>(expense?.method ?? '50_50');
  const [detail, setDetail] = useState(
    expense && mine !== undefined ? (expense.method === 'porcentaje' ? String(Math.round((mine / expense.amount) * 10000) / 100) : String(mine)) : '',
  );
  const total = parseMoney(amount);
  const value = method === 'porcentaje' ? (detail ? Number(detail.replace(',', '.')) : NaN) : (parseMoney(detail) ?? NaN);
  const share = total && method !== 'proporcional' ? firstShare(method, total, Number.isNaN(value) ? null : value, [0, 0]) : null;

  return (
    <RecordForm onSubmit={(values) => saveExpense(expense?.id ?? null, values)} onDone={onClose} onCancel={onClose}>
      <Labeled label="Concepto" wide>
        <input name="title" required maxLength={200} className="nl-input" defaultValue={expense?.title} placeholder="Mercado del mes" />
      </Labeled>
      <Labeled label="Valor (COP)">
        <input name="amount" required inputMode="numeric" className="nl-input" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Labeled>
      <Labeled label="Fecha">
        <input name="spent_on" type="date" required className="nl-input" defaultValue={expense?.spent_on ?? viewer.today} />
      </Labeled>
      <Labeled label="Categoría">
        <select name="category" className="nl-input" defaultValue={expense?.category ?? 'Mercado'}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Labeled>
      <Labeled label="Quién pagó">
        <select name="paid_by" className="nl-input" defaultValue={expense?.paid_by ?? viewer.me}>
          {viewer.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="Cómo se divide">
        <select
          name="method"
          className="nl-input"
          value={method}
          onChange={(e) => {
            setMethod(e.target.value as SplitMethod);
            setDetail('');
          }}
        >
          {Object.entries(METHODS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </Labeled>
      {(method === 'porcentaje' || method === 'valor') && (
        <Labeled label={method === 'porcentaje' ? `Porcentaje de ${first?.name}` : `Parte de ${first?.name} (COP)`}>
          <input name="detail" required inputMode="decimal" className="nl-input" value={detail} onChange={(e) => setDetail(e.target.value)} />
        </Labeled>
      )}
      <p className="text-sm text-muted sm:col-span-2" aria-live="polite">
        {method === 'proporcional'
          ? 'Se reparte según lo que ganó cada quien en el mes del gasto.'
          : share !== null && total && `${first?.name} ${formatCOP(share)} · ${second?.name} ${formatCOP(total - share)}`}
      </p>
      <Labeled label="Notas" wide>
        <textarea name="notes" rows={2} maxLength={5000} className="nl-input" defaultValue={expense?.notes ?? ''} />
      </Labeled>
    </RecordForm>
  );
}

function Stats({ viewer, month, expenses, incomes, spent }: Pick<Props, 'viewer' | 'month' | 'expenses' | 'incomes'> & { spent: Expense[] }) {
  const total = sum(spent);
  const byCategory = Object.entries(
    spent.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.category ?? 'Otros']: (acc[e.category ?? 'Otros'] ?? 0) + e.amount }), {}),
  ).sort((a, b) => b[1] - a[1]);
  const biggest = byCategory[0]?.[1] ?? 1;
  const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5)).map((m) => ({
    month: m,
    ingresos: sum(incomes.filter((i) => i.received_on.startsWith(m))),
    gastos: sum(expenses.filter((e) => e.spent_on.startsWith(m))),
  }));
  const top = Math.max(1, ...months.flatMap((m) => [m.ingresos, m.gastos]));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Section title="Gastos por categoría">
        {byCategory.map(([category, amount]) => (
          <div key={category} className="grid gap-1.5">
            <p className="flex justify-between gap-2 text-sm">
              <span>{category}</span>
              <span className="tabular-nums">
                <strong>{formatCOP(amount)}</strong> <span className="text-muted">{Math.round((amount / total) * 100)}%</span>
              </span>
            </p>
            <Bar percent={(amount / biggest) * 100} />
          </div>
        ))}
        {byCategory.length === 0 && <Empty>No hay gastos en este mes.</Empty>}
      </Section>

      <Section title="Quién pagó">
        {viewer.people.map((p, i) => {
          const amount = sum(spent.filter((e) => e.paid_by === p.id));
          return (
            <div key={p.id} className="grid gap-1.5">
              <p className="flex justify-between gap-2 text-sm">
                <span>{p.name}</span>
                <span className="tabular-nums">
                  <strong>{formatCOP(amount)}</strong> <span className="text-muted">{total ? Math.round((amount / total) * 100) : 0}%</span>
                </span>
              </p>
              <Bar percent={total ? (amount / total) * 100 : 0} color={PEOPLE_COLORS[i]} />
            </div>
          );
        })}
      </Section>

      <div className="lg:col-span-2">
        <Section title="Últimos seis meses">
          {months.map((m) => (
            <div key={m.month} className="grid gap-1.5 sm:grid-cols-[10rem_1fr] sm:items-center">
              <p className="text-sm font-semibold first-letter:uppercase">{formatMonth(m.month)}</p>
              <div className="grid gap-1">
                {(['ingresos', 'gastos'] as const).map((kind) => (
                  <div key={kind} className="grid grid-cols-[4.5rem_1fr_7rem] items-center gap-2 text-xs">
                    <span className="text-muted first-letter:uppercase">{kind}</span>
                    <Bar percent={(m[kind] / top) * 100} color={COLORS[kind]} />
                    <span className="text-right font-semibold tabular-nums">{formatCOP(m[kind])}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Section>
      </div>
    </div>
  );
}
