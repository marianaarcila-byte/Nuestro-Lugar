'use client';

import { House, Lock, LogOut, Menu, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { logout } from '@/app/actions';
import type { Module } from '@/lib/modules';
import { MODULE_ICONS } from './icons';

type Props = { name: string; modules: Module[]; children: ReactNode };

export function Shell({ name, modules, children }: Props) {
  const drawer = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  // Cierra el menú si se agranda la pantalla: ahí ya se ve el menú fijo.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 60rem)');
    const close = () => drawer.current?.close();
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);

  const closeDrawer = () => drawer.current?.close();
  const link = (href: string, Icon: typeof House, label: string, isPrivate = false) => (
    <li key={href}>
      <Link href={href} aria-current={pathname === href ? 'page' : undefined} onClick={closeDrawer}>
        <Icon size={20} aria-hidden />
        <span>{label}</span>
        {isPrivate && <Lock size={14} aria-label="Solo lo ves tú" />}
      </Link>
    </li>
  );

  const menu = (
    <nav aria-label="Principal" className="menu">
      <ul>
        {link('/', House, 'Inicio')}
        {modules.map((m) => link(`/${m.id}`, MODULE_ICONS[m.id], m.name, m.owner !== null))}
      </ul>
      <ul>
        {link('/configuracion', Settings, 'Configuración')}
        <li>
          <form action={logout}>
            <button>
              <LogOut size={20} aria-hidden />
              <span>Cerrar sesión de {name}</span>
            </button>
          </form>
        </li>
      </ul>
    </nav>
  );

  return (
    <div className="shell">
      <aside className="sidebar">
        <p className="brand">Nuestro Lugar</p>
        {menu}
      </aside>
      <header className="topbar">
        <button className="icon-button" aria-label="Abrir menú" onClick={() => drawer.current?.showModal()}>
          <Menu aria-hidden />
        </button>
        <p className="brand">Nuestro Lugar</p>
      </header>
      <dialog
        ref={drawer}
        className="drawer"
        aria-label="Menú"
        onClick={(e) => e.target === e.currentTarget && closeDrawer()}
      >
        <div className="drawer-body">
          <div className="drawer-head">
            <p className="brand">Nuestro Lugar</p>
            <button className="icon-button" aria-label="Cerrar menú" onClick={closeDrawer}>
              <X aria-hidden />
            </button>
          </div>
          {menu}
        </div>
      </dialog>
      <main className="content" key={pathname}>
        {children}
      </main>
    </div>
  );
}
