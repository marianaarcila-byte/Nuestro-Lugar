'use client';

import { House, Lock, LogOut, Menu, SlidersHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { logout } from '@/app/actions';
import type { Module } from '@/lib/modules';
import { Logo, MODULE_ICONS } from './icons';
import { ToastProvider } from './ui';

type Props = { name: string; modules: Module[]; children: ReactNode };

export function Shell({ name, modules, children }: Props) {
  const drawer = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  // Cierra el menú si se agranda la pantalla: ahí ya se ve el menú fijo.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 64rem)');
    const close = () => drawer.current?.close();
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);

  const closeDrawer = () => drawer.current?.close();
  const link = (href: string, Icon: typeof House, label: string, isPrivate = false) => (
    <li key={href}>
      <Link href={href} className="menu-item" aria-current={pathname === href ? 'page' : undefined} onClick={closeDrawer}>
        <Icon size={17} aria-hidden />
        <span className="flex-1">{label}</span>
        {isPrivate && <Lock size={14} className="opacity-70" aria-label="Solo lo ves tú" />}
      </Link>
    </li>
  );

  const menu = (
    <nav aria-label="Principal" className="flex flex-1 flex-col justify-between gap-6 overflow-y-auto p-3">
      <ul className="grid gap-1">
        {link('/', House, 'Inicio')}
        {modules.map((m) => link(`/${m.id}`, MODULE_ICONS[m.id], m.name, m.owner !== null))}
      </ul>
      <ul className="grid gap-1 border-t border-line pt-3">
        {link('/configuracion', SlidersHorizontal, 'Configuración')}
        <li>
          <form action={logout}>
            <button className="menu-item">
              <LogOut size={17} aria-hidden />
              Cerrar sesión
            </button>
          </form>
        </li>
      </ul>
    </nav>
  );

  return (
    <ToastProvider>
      <header className="sticky top-0 z-30 border-b border-line bg-white/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="flex h-16 items-center gap-2 px-3 sm:px-5">
          <button className="icon-button lg:hidden" aria-label="Abrir menú" onClick={() => drawer.current?.showModal()}>
            <Menu size={20} aria-hidden />
          </button>
          <Link href="/" className="flex items-center gap-2.5">
            <Logo />
            <span>
              <span className="block text-base leading-tight font-bold tracking-tight">Nuestro Lugar</span>
              <span className="hidden text-xs text-muted sm:block">Mariana y Felipe</span>
            </span>
          </Link>
          <p className="ml-auto flex items-center gap-2 rounded-xl border border-line bg-app px-3 py-1.5 text-sm font-semibold">
            <span className="size-2 rounded-full bg-accent" aria-hidden />
            <span className="sr-only">Sesión de</span> {name}
          </p>
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[17rem_1fr]">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] border-r border-line bg-white lg:flex">{menu}</aside>
        <main key={pathname} className="view-enter mx-auto w-full max-w-7xl min-w-0 px-4 pt-6 pb-16 sm:px-6 sm:pt-8">
          {children}
        </main>
      </div>

      <dialog ref={drawer} className="drawer" aria-label="Menú" onClick={(e) => e.target === e.currentTarget && closeDrawer()}>
        <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-center gap-2.5 border-b border-line p-4">
            <Logo />
            <p className="flex-1">
              <span className="block text-sm font-bold">Nuestro Lugar</span>
              <span className="text-xs text-muted">Sesión de {name}</span>
            </p>
            <button className="icon-button" aria-label="Cerrar menú" onClick={closeDrawer}>
              <X size={20} aria-hidden />
            </button>
          </div>
          {menu}
        </div>
      </dialog>
    </ToastProvider>
  );
}
