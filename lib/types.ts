/** Filas de Supabase, tal como están en supabase/migrations. Fechas: AAAA-MM-DD o ISO. */
export type Person = { id: string; name: string };

export type Task = { id: string; title: string; assignee_id: string | null; frequency: string | null; status: string; due: string | null; notes: string | null };
export type ShoppingItem = { id: string; name: string; qty: string | null; category: string | null; priority: string | null; bought: boolean; notes: string | null };
export type Service = { id: string; name: string; kind: string | null; amount: number | null; due: string | null; assignee_id: string | null; status: string; notes: string | null };

export type Expense = { id: string; title: string; amount: number; paid_by: string; method: SplitMethod; category: string | null; spent_on: string; notes: string | null };
export type SplitMethod = '50_50' | 'proporcional' | 'porcentaje' | 'valor';
export type Share = { expense_id: string; member_id: string; amount: number };
export type Income = { id: string; member_id: string; amount: number; received_on: string; notes: string | null };
export type Budget = { id: string; category: string; month: string; amount: number };
export type Debt = { id: string; debtor_id: string; creditor_id: string; amount: number; reason: string | null };
export type DebtPayment = { id: string; debt_id: string; amount: number; paid_on: string };

export type Reason = { id: string; author_id: string; body: string };
export type Question = { id: string; body: string };
export type Letter = { id: string; author_id: string; title: string; open_date: string; body: string | null };
export type Place = { id: string; title: string; kind: string | null; location: string | null; budget: number | null; status: string; notes: string | null };
export type Media = { id: string; title: string; kind: string | null; platform: string | null; status: string | null };
export type Review = { media_id: string; author_id: string; rating: number | null; body: string | null };
export type Moment = { id: string; title: string; happened_on: string; kind: string; notes: string | null; photo_path: string | null };

export type Goal = { id: string; owner_id: string | null; private_to: string | null; title: string; category: string | null; target: number | null; notes: string | null };
export type GoalEntry = { id: string; goal_id: string; amount: number; created_at: string };

export type Habit = { id: string; name: string; frequency: string | null; notes: string | null };
export type HabitStatus = 'completado' | 'no_realizado' | 'descanso';
export type HabitLog = { habit_id: string; day: string; status: HabitStatus };

export type Car = { id: string; name: string; ref: string | null; series: string | null; year: number | null; qty: number; price: number | null; status: string; photo_path: string | null; notes: string | null };
export type Sale = { id: string; item_id: string | null; price: number; sold_on: string; buyer: string | null };
export type Hunt = { id: string; name: string; ref: string | null; max_price: number | null; priority: string | null; status: string; notes: string | null };
export type Business = { id: string; title: string; kind: string | null; cost: number | null; est_sale: number | null; notes: string | null };

export type CalendarEvent = { id: string; title: string; starts_at: string; ends_at: string | null; private_to: string | null; notes: string | null };
