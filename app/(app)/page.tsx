import Link from 'next/link';
import { MODULE_ICONS, MOTIF_ICONS } from '@/components/icons';
import { getMember } from '@/lib/member';
import { orderedModules } from '@/lib/modules';

export default async function HomePage() {
  const member = await getMember();
  if (!member) return null; // El layout ya explica qué falta.
  const Motif = MOTIF_ICONS[member.preferences.motif];

  return (
    <>
      <section className="hero">
        <h1>Hola, {member.name}</h1>
        <Motif className="hero-art" strokeWidth={1} aria-hidden />
      </section>
      <ul className="module-list">
        {orderedModules(member.person, member.preferences.menuOrder).map((m) => {
          const Icon = MODULE_ICONS[m.id];
          return (
            <li key={m.id}>
              <Link href={`/${m.id}`}>
                <Icon size={24} aria-hidden />
                <div>
                  <h2>{m.name}</h2>
                  <p className="muted">
                    {m.description}
                    {m.owner && ' Solo lo ves tú.'}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
