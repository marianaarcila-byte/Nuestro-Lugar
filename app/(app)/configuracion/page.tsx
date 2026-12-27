import type { Metadata } from 'next';
import { SettingsForm } from '@/components/settings-form';
import { getMember } from '@/lib/member';
import { orderedModules } from '@/lib/modules';

export const metadata: Metadata = { title: 'Configuración' };

export default async function SettingsPage() {
  const member = await getMember();
  if (!member) return null;
  return (
    <>
      <h1>Configuración</h1>
      <p className="muted">Estos cambios son solo para ti, {member.name}. Se guardan al momento.</p>
      <SettingsForm
        initial={member.preferences}
        modules={orderedModules(member.person, member.preferences.menuOrder)}
      />
    </>
  );
}
