import type { Metadata } from 'next';
import { ModulePlaceholder } from '@/components/module-placeholder';

export const metadata: Metadata = { title: 'Finanzas' };

export default function Page() {
  return <ModulePlaceholder id="finanzas" />;
}
