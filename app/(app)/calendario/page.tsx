import type { Metadata } from 'next';
import { CalendarView } from '@/components/calendar-view';
import { allRows, getViewer } from '@/lib/db';
import { today } from '@/lib/format';
import { requireModule } from '@/lib/member';
import { createClient } from '@/lib/supabase/server';
import type { CalendarEvent } from '@/lib/types';

export const metadata: Metadata = { title: 'Agenda' };

export default async function Page() {
  const { member } = await requireModule('calendario');
  const db = await createClient();
  const [viewer, events] = await Promise.all([
    getViewer(member, today()),
    allRows<CalendarEvent>((a, b) => db.from('events').select('id, title, starts_at, ends_at, private_to, notes').order('starts_at').order('id').range(a, b)),
  ]);
  return <CalendarView viewer={viewer} events={events} />;
}
