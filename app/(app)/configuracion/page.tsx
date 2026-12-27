import type { Metadata } from 'next';
import { SettingsForm } from '@/components/settings-form';
import { getMember } from '@/lib/member';
import { orderedModules } from '@/lib/modules';

export const metadata: Metadata = { title: 'Configuración' };

export default async function SettingsPage() {
  const member = await getMember();
  if (!member) return null;
  return (
    <div className="grid max-w-4xl gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configuración de {member.name}</h1>
        <p className="mt-1 text-sm text-muted">Los cambios se guardan al momento y solo se aplican a tu cuenta.</p>
      </div>
      <SettingsForm
        initial={member.preferences}
        modules={orderedModules(member.person, member.preferences.menuOrder)}
      />
    </div>
  );
}
