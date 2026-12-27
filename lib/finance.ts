import type { Expense, Share, SplitMethod } from './types';

export const METHODS: Record<SplitMethod, string> = {
  '50_50': 'Mitad y mitad',
  proporcional: 'Según ingresos',
  porcentaje: 'Por porcentaje',
  valor: 'Valores exactos',
};

/**
 * Cuánto le corresponde a la primera persona; el resto es de la otra, así las
 * partes siempre suman el total exacto. `detail`: su porcentaje o su valor.
 */
export function firstShare(method: SplitMethod, amount: number, detail: number | null, incomes: [number, number]): number | null {
  switch (method) {
    case '50_50':
      return Math.ceil(amount / 2);
    case 'proporcional': {
      const total = incomes[0] + incomes[1];
      return total > 0 ? Math.round((amount * incomes[0]) / total) : null;
    }
    case 'porcentaje':
      return detail !== null && detail >= 0 && detail <= 100 ? Math.round((amount * detail) / 100) : null;
    case 'valor':
      return detail !== null && detail >= 0 && detail <= amount ? detail : null;
  }
}

/** Positivo: la segunda persona le debe a la primera por los gastos dados. */
export function balance(expenses: Expense[], shares: Share[], first: string) {
  const payer = new Map(expenses.map((e) => [e.id, e.paid_by]));
  return shares.reduce((sum, s) => {
    const paidBy = payer.get(s.expense_id);
    if (!paidBy || paidBy === s.member_id) return sum;
    return paidBy === first ? sum + s.amount : sum - s.amount;
  }, 0);
}
