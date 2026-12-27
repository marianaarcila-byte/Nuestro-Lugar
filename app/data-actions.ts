'use server';

import { revalidatePath } from 'next/cache';
import { DAY, entity, isEntityName, parseValues, UUID, type EntityName } from '@/lib/entities';
import { firstShare, METHODS } from '@/lib/finance';
import { addMonths, nextMonthDay, parseMoney, today } from '@/lib/format';
import { checkCar, IMPORT_MAX, type ImportCar } from '@/lib/import-cars';
import { getMember } from '@/lib/member';
import { getPeople } from '@/lib/db';
import { STARTER_QUESTIONS } from '@/lib/questions';
import { createClient } from '@/lib/supabase/server';
import { nextDue } from '@/lib/tasks';
import type { HabitStatus, SplitMethod, Task } from '@/lib/types';

/**
 * Acciones de todos los módulos. Usan la sesión de quien llama, así que RLS decide
 * qué puede tocar; aquí solo se validan los datos y se explican los errores.
 */
export type Result = { ok: true; message?: string } | { ok: false; error: string };
type DbError = { code?: string; message: string };

const fail = (error: string): Result => ({ ok: false, error });
const NOT_FOUND = 'Ese registro ya no existe o no tienes permiso para cambiarlo.';
const INVALID = 'Los datos no son válidos.';

function explain(error: DbError): Result {
  console.error('Supabase', error.code, error.message);
  if (error.code === '23505') return fail('Ya existe uno igual.');
  if (error.code === '23503') return fail('No se puede eliminar porque otros registros dependen de este.');
  if (error.code === 'P0001') return fail(`${error.message}.`); // Mensajes propios de la base, en español.
  if (error.code === '42501') return fail('No tienes permiso para hacer esto.');
  if (error.code === 'PGRST205' || error.code === '42P01') return fail('Falta ejecutar la migración 002 en Supabase.');
  return fail('No se pudo guardar. Intenta de nuevo.');
}

function done(message?: string): Result {
  revalidatePath('/', 'layout');
  return { ok: true, message };
}

async function context() {
  const member = await getMember();
  if (!member) throw new Error('Cuenta sin vincular');
  return { member, supabase: await createClient() };
}

const photoField = (name: EntityName) => entity(name).fields.find((f) => f.type === 'photo');

export async function saveEntity(name: string, id: string | null, input: Record<string, string>): Promise<Result> {
  if (!isEntityName(name) || (id !== null && !UUID.test(id)) || typeof input !== 'object') return fail(INVALID);
  const { member, supabase } = await context();
  const parsed = parseValues(name, input, member.id);
  if ('error' in parsed) return fail(parsed.error);
  const { values } = parsed;

  if (id === null) {
    const { error } = await supabase.from(name).insert(values);
    if (error) return explain(error);
    if (name === 'hw_sales' && typeof values.item_id === 'string') return afterSale(values.item_id);
    return done();
  }

  const photo = photoField(name);
  const before = photo && (await supabase.from(name).select('photo_path').eq('id', id).maybeSingle()).data;
  const { data, error } = await supabase.from(name).update(values).eq('id', id).select('id');
  if (error) return explain(error);
  if (data.length === 0) return fail(NOT_FOUND);
  if (before?.photo_path && before.photo_path !== values.photo_path) await supabase.storage.from('photos').remove([before.photo_path]);
  return done();
}

export async function deleteEntity(name: string, id: string): Promise<Result> {
  return isEntityName(name) ? remove(name, id, photoField(name) ? 'id, photo_path' : 'id') : fail(INVALID);
}
export const deleteExpense = async (id: string) => remove('expenses', id, 'id');
export const deleteLetter = async (id: string) => remove('letters', id, 'id');

async function remove(table: string, id: string, columns: string): Promise<Result> {
  if (!UUID.test(id)) return fail(INVALID);
  const { supabase } = await context();
  const { data, error } = await supabase.from(table).delete().eq('id', id).select(columns);
  if (error) return explain(error);
  const [row] = data as unknown as { photo_path?: string | null }[];
  if (!row) return fail(NOT_FOUND);
  if (row.photo_path) await supabase.storage.from('photos').remove([row.photo_path]);
  return done();
}

/** Recibe la foto ya reducida a JPG por el navegador y devuelve su ruta en el bucket privado. */
export async function uploadPhoto(form: FormData): Promise<{ path: string } | { error: string }> {
  const { member, supabase } = await context();
  const file = form.get('file');
  if (!(file instanceof File) || file.type !== 'image/jpeg' || file.size > 3_500_000) return { error: 'La foto no es válida o pesa demasiado.' };
  const path = `${form.get('folder') === 'mine' ? member.id : 'shared'}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('photos').upload(path, file, { contentType: 'image/jpeg' });
  if (error) {
    console.error('Storage', error.message);
    return { error: 'No se pudo subir la foto. Intenta de nuevo.' };
  }
  return { path };
}

/* ---------- Hogar ---------- */

export async function setTaskStatus(id: string, status: 'pendiente' | 'completada' | 'no_realizada'): Promise<Result> {
  if (!UUID.test(id) || !['pendiente', 'completada', 'no_realizada'].includes(status)) return fail(INVALID);
  const { supabase } = await context();
  const { data: task } = await supabase.from('tasks').select('frequency, due').eq('id', id).maybeSingle<Pick<Task, 'frequency' | 'due'>>();
  if (!task) return fail(NOT_FOUND);
  const now = today();
  // Al reabrir una que se repite, vuelve a hoy: su fecha ya había avanzado.
  const reopened = task.due && task.due > now && nextDue(task, now) !== task.due ? now : task.due;
  const due = status === 'pendiente' ? reopened : nextDue(task, now);
  const { error } = await supabase.from('tasks').update({ status, due }).eq('id', id);
  return error ? explain(error) : done();
}

export async function setBought(id: string, bought: boolean): Promise<Result> {
  if (!UUID.test(id)) return fail(INVALID);
  const { supabase } = await context();
  const { error } = await supabase.from('shopping_items').update({ bought: bought === true }).eq('id', id);
  return error ? explain(error) : done();
}

export async function clearBought(): Promise<Result> {
  const { supabase } = await context();
  const { error } = await supabase.from('shopping_items').delete().eq('bought', true);
  return error ? explain(error) : done('Lista limpia');
}

/** `next`: deja el servicio pendiente para el mismo día del mes siguiente. */
export async function setService(id: string, action: 'pagado' | 'pendiente' | 'next'): Promise<Result> {
  if (!UUID.test(id) || !['pagado', 'pendiente', 'next'].includes(action)) return fail(INVALID);
  const { supabase } = await context();
  let change: { status: string; due?: string } = { status: action };
  if (action === 'next') {
    const { data } = await supabase.from('services').select('due').eq('id', id).maybeSingle<{ due: string | null }>();
    if (!data) return fail(NOT_FOUND);
    change = { status: 'pendiente', due: nextMonthDay(data.due ?? today()) };
  }
  const { error } = await supabase.from('services').update(change).eq('id', id);
  return error ? explain(error) : done();
}

/* ---------- Finanzas ---------- */

export async function saveExpense(id: string | null, input: Record<string, string>): Promise<Result> {
  const { supabase } = await context();
  const [first, second] = await getPeople();
  if (!first || !second) return fail('Hacen falta las dos personas en members para repartir un gasto.');

  const title = (input.title ?? '').trim().slice(0, 200);
  const amount = parseMoney(input.amount ?? '');
  const method = input.method as SplitMethod;
  const day = input.spent_on ?? '';
  if (!title) return fail('Falta el concepto.');
  if (!amount) return fail('Escribe un valor mayor que cero.');
  if (!Object.hasOwn(METHODS, method) || !DAY.test(day) || ![first.id, second.id].includes(input.paid_by ?? '') || (id !== null && !UUID.test(id))) return fail(INVALID);

  let incomes: [number, number] = [0, 0];
  if (method === 'proporcional') {
    const month = day.slice(0, 7);
    const { data, error } = await supabase.from('incomes').select('member_id, amount').gte('received_on', `${month}-01`).lt('received_on', `${addMonths(month, 1)}-01`);
    if (error) return explain(error);
    const total = (person: string) => data.filter((i) => i.member_id === person).reduce((sum, i) => sum + i.amount, 0);
    incomes = [total(first.id), total(second.id)];
    if (incomes[0] + incomes[1] === 0) return fail('Para dividir según ingresos, registra primero los ingresos de ese mes.');
  }
  const detail = method === 'porcentaje' ? Number((input.detail ?? '').replace(',', '.') || NaN) : parseMoney(input.detail ?? '');
  const share = firstShare(method, amount, Number.isNaN(detail) ? null : detail, incomes);
  if (share === null) return fail(method === 'porcentaje' ? 'El porcentaje debe estar entre 0 y 100.' : `La parte de ${first.name} debe estar entre 0 y el total.`);

  const { data: created, error } = await supabase.rpc('add_expense', {
    p_title: title,
    p_amount: amount,
    p_paid_by: input.paid_by,
    p_method: method,
    p_category: input.category || 'Otros',
    p_shares: { [first.id]: share, [second.id]: amount - share },
  });
  if (error) return explain(error);

  const details = await supabase.from('expenses').update({ spent_on: day, notes: (input.notes ?? '').trim().slice(0, 5000) || null }).eq('id', created);
  if (details.error) {
    await supabase.from('expenses').delete().eq('id', created);
    return explain(details.error);
  }
  // El reparto solo se puede crear completo, así que editar es crear el nuevo y quitar el anterior.
  if (id !== null) {
    const old = await supabase.from('expenses').delete().eq('id', id);
    if (old.error) {
      await supabase.from('expenses').delete().eq('id', created);
      return explain(old.error);
    }
  }
  return done();
}

/* ---------- Relación ---------- */

export async function drawQuestion(): Promise<{ question: string } | { error: string }> {
  const { supabase } = await context();
  const [questions, views] = await Promise.all([
    supabase.from('questions').select('id, body'),
    supabase.from('question_views').select('cycle, question_id').order('cycle', { ascending: false }).limit(1000),
  ]);
  if (questions.error || views.error) return { error: 'No se pudo sacar una pregunta. Intenta de nuevo.' };
  let cycle: number = views.data[0]?.cycle ?? 1;
  const seen = new Set(views.data.filter((v) => v.cycle === cycle).map((v) => v.question_id));
  let left = questions.data.filter((q) => !seen.has(q.id));
  if (left.length === 0) {
    cycle++;
    left = questions.data;
  }
  const question = left[Math.floor(Math.random() * left.length)];
  if (!question) return { error: 'Todavía no hay preguntas.' };
  const { error } = await supabase.from('question_views').upsert({ cycle, question_id: question.id }, { onConflict: 'cycle,question_id' });
  if (error) return { error: 'No se pudo sacar una pregunta. Intenta de nuevo.' };
  revalidatePath('/hitos');
  return { question: question.body };
}

export async function addStarterQuestions(): Promise<Result> {
  const { supabase } = await context();
  const { error } = await supabase
    .from('questions')
    .upsert(STARTER_QUESTIONS.map((body) => ({ body })), { onConflict: 'body', ignoreDuplicates: true });
  return error ? explain(error) : done('Preguntas agregadas');
}

export async function saveLetter(id: string | null, input: Record<string, string>): Promise<Result> {
  const title = (input.title ?? '').trim().slice(0, 200);
  const body = (input.body ?? '').trim().slice(0, 20_000);
  const open_date = input.open_date ?? '';
  if (!title || !body || !DAY.test(open_date)) return fail('Completa el título, la fecha y la carta.');
  if (id !== null && !UUID.test(id)) return fail(INVALID);
  const { supabase } = await context();

  if (id === null) {
    const letter = crypto.randomUUID();
    const { error } = await supabase.from('letters').insert({ id: letter, title, open_date });
    if (error) return explain(error);
    const text = await supabase.from('letter_bodies').insert({ letter_id: letter, body });
    if (text.error) {
      await supabase.from('letters').delete().eq('id', letter);
      return explain(text.error);
    }
    return done('Carta guardada');
  }
  // Primero la fecha: así un texto nuevo nunca queda visible antes de tiempo.
  const { data, error } = await supabase.from('letters').update({ title, open_date }).eq('id', id).select('id');
  if (error) return explain(error);
  if (data.length === 0) return fail(NOT_FOUND);
  const text = await supabase.from('letter_bodies').update({ body }).eq('letter_id', id);
  return text.error ? explain(text.error) : done('Carta guardada');
}

export async function saveReview(mediaId: string, rating: number, body: string): Promise<Result> {
  if (!UUID.test(mediaId) || ![1, 2, 3, 4, 5].includes(rating)) return fail('Elige de 1 a 5 estrellas.');
  const { member, supabase } = await context();
  const { error } = await supabase
    .from('reviews')
    .upsert({ media_id: mediaId, author_id: member.id, rating, body: String(body).trim().slice(0, 5000) || null }, { onConflict: 'media_id,author_id' });
  return error ? explain(error) : done('Reseña guardada');
}

export async function setStatus(table: 'places' | 'media', id: string, status: string): Promise<Result> {
  const allowed = { places: ['pendiente', 'realizada'], media: ['Por ver', 'Viendo', 'Terminada'] };
  if (!Object.hasOwn(allowed, table) || !allowed[table].includes(status) || !UUID.test(id)) return fail(INVALID);
  const { supabase } = await context();
  const { error } = await supabase.from(table).update({ status }).eq('id', id);
  return error ? explain(error) : done();
}

/* ---------- Hábitos (Mariana) ---------- */

export async function setHabit(habitId: string, day: string, status: HabitStatus | null): Promise<Result> {
  if (!UUID.test(habitId) || !DAY.test(day) || day > today()) return fail(INVALID);
  if (status !== null && !['completado', 'no_realizado', 'descanso'].includes(status)) return fail(INVALID);
  const { supabase } = await context();
  const { error } =
    status === null
      ? await supabase.from('habit_logs').delete().eq('habit_id', habitId).eq('day', day)
      : await supabase.from('habit_logs').upsert({ habit_id: habitId, day, status }, { onConflict: 'habit_id,day' });
  return error ? explain(error) : done();
}

/* ---------- Hot Wheels (Felipe) ---------- */

/** Una venta saca una unidad; con la última, el carrito queda como vendido. */
async function afterSale(itemId: string): Promise<Result> {
  const { supabase } = await context();
  const { data: car } = await supabase.from('hw_items').select('qty').eq('id', itemId).maybeSingle<{ qty: number }>();
  const { error } = car
    ? await supabase.from('hw_items').update(car.qty > 1 ? { qty: car.qty - 1 } : { status: 'vendido' }).eq('id', itemId)
    : { error: { message: 'carrito no encontrado' } };
  if (error) {
    console.error('Venta sin actualizar inventario', error.message);
    return done('Venta guardada, pero revisa el estado del carrito');
  }
  return done('Venta registrada');
}

export async function gotIt(huntId: string): Promise<Result> {
  if (!UUID.test(huntId)) return fail(INVALID);
  const { supabase } = await context();
  const { error } = await supabase.rpc('got_it', { p_hunt: huntId });
  return error ? explain(error) : done('¡Conseguido! Ya está en tu colección');
}

/** Se guarda todo o nada: es una sola inserción. */
export async function importCars(cars: ImportCar[]): Promise<Result> {
  if (!Array.isArray(cars) || cars.length === 0 || cars.length > IMPORT_MAX) return fail(INVALID);
  const checked = cars.map((car) => checkCar(car ?? {}));
  const valid = checked.filter((car) => typeof car !== 'string');
  if (valid.length !== cars.length) return fail('El archivo tiene filas que no son válidas. No se importó nada.');
  const { supabase } = await context();
  const { error } = await supabase.from('hw_items').insert(valid);
  return error ? explain(error) : done(`${valid.length} carritos importados`);
}
