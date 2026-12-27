import type { Metadata } from 'next';
import { CarsView } from '@/components/cars-view';
import { allRows, getViewer, signPhotos } from '@/lib/db';
import { today } from '@/lib/format';
import { requireModule } from '@/lib/member';
import { createClient } from '@/lib/supabase/server';
import type { Business, Car, Hunt, Sale } from '@/lib/types';

export const metadata: Metadata = { title: 'Privado' };

export default async function Page() {
  const { member } = await requireModule('hot-wheels');
  const db = await createClient();
  const [viewer, cars, sales, hunts, businesses] = await Promise.all([
    getViewer(member, today()),
    allRows<Car>((a, b) => db.from('hw_items').select('*').order('id').range(a, b)),
    allRows<Sale>((a, b) => db.from('hw_sales').select('*').order('sold_on', { ascending: false }).order('id').range(a, b)),
    allRows<Hunt>((a, b) => db.from('hw_hunt').select('*').order('name').order('id').range(a, b)),
    allRows<Business>((a, b) => db.from('businesses').select('*').order('title').order('id').range(a, b)),
  ]);
  return <CarsView {...{ viewer, cars, sales, hunts, businesses }} photos={await signPhotos(cars)} />;
}
