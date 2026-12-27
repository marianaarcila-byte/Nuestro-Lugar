import type { Metadata } from 'next';
import { StoryView } from '@/components/story-view';
import { allRows, getViewer, rows, signPhotos } from '@/lib/db';
import { daysSince, today } from '@/lib/format';
import { requireModule } from '@/lib/member';
import { createClient } from '@/lib/supabase/server';
import type { Letter, Media, Moment, Place, Question, Reason, Review } from '@/lib/types';

export const metadata: Metadata = { title: 'Relación' };

export default async function Page() {
  const { member } = await requireModule('hitos');
  const db = await createClient();

  async function loadMoments() {
    const result = await db.from('moments').select('*').order('happened_on', { ascending: false }).order('id').limit(1000);
    if (result.error?.code === 'PGRST205' || result.error?.code === '42P01') return null; // Falta la migración 002.
    return rows<Moment>(result);
  }

  const [viewer, reasons, questions, letters, bodies, places, media, reviews, moments] = await Promise.all([
    getViewer(member, today()),
    allRows<Reason>((a, b) => db.from('reasons').select('*').order('id').range(a, b)),
    allRows<Question>((a, b) => db.from('questions').select('*').order('body').range(a, b)),
    allRows<Omit<Letter, 'body'>>((a, b) => db.from('letters').select('*').order('open_date').order('id').range(a, b)),
    // RLS no entrega el texto de una carta sellada: la app ni siquiera lo recibe.
    allRows<{ letter_id: string; body: string }>((a, b) => db.from('letter_bodies').select('*').order('letter_id').range(a, b)),
    allRows<Place>((a, b) => db.from('places').select('*').order('title').order('id').range(a, b)),
    allRows<Media>((a, b) => db.from('media').select('*').order('title').order('id').range(a, b)),
    allRows<Review>((a, b) => db.from('reviews').select('*').order('media_id').order('author_id').range(a, b)),
    loadMoments(),
  ]);
  const text = new Map(bodies.map((l) => [l.letter_id, l.body]));

  return (
    <StoryView
      {...{ viewer, reasons, questions, places, media, reviews, moments }}
      letters={letters.map((l) => ({ ...l, body: text.get(l.id) ?? null }))}
      days={daysSince(process.env.RELATIONSHIP_START)}
      photos={await signPhotos(moments ?? [])}
    />
  );
}
