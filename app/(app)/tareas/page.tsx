import type { Metadata } from 'next';
import { HomeView } from '@/components/home-view';
import { allRows, getViewer } from '@/lib/db';
import { today } from '@/lib/format';
import { requireModule } from '@/lib/member';
import { createClient } from '@/lib/supabase/server';
import type { Service, ShoppingItem, Task } from '@/lib/types';

export const metadata: Metadata = { title: 'Hogar' };

export default async function Page() {
  const { member } = await requireModule('tareas');
  const db = await createClient();
  const [viewer, tasks, shopping, services] = await Promise.all([
    getViewer(member, today()),
    allRows<Task>((a, b) => db.from('tasks').select('*').order('id').range(a, b)),
    allRows<ShoppingItem>((a, b) => db.from('shopping_items').select('*').order('id').range(a, b)),
    allRows<Service>((a, b) => db.from('services').select('*').order('id').range(a, b)),
  ]);
  return <HomeView viewer={viewer} tasks={tasks} shopping={shopping} services={services} />;
}
