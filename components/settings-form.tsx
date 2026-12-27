'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { useRef, useState, useTransition } from 'react';
import { savePreferences } from '@/app/actions';
import type { Module } from '@/lib/modules';
import { ANIMATIONS, MOTIFS, THEMES, type Preferences } from '@/lib/preferences';
import { MODULE_ICONS } from './icons';
import { useToast } from './ui';

export function SettingsForm({ initial, modules }: { initial: Preferences; modules: Module[] }) {
  const [prefs, setPrefs] = useState<Preferences>({ ...initial, menuOrder: modules.map((m) => m.id) });
  const [, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useToast();

  /** `wait` evita guardar en cada paso mientras se arrastra el selector de color. */
  function update(change: Partial<Preferences>, wait = 0) {
    const next = { ...prefs, ...change };
    setPrefs(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      startTransition(async () => {
        const { ok } = await savePreferences(next).catch(() => ({ ok: false }));
        if (ok) toast('Cambios guardados');
        else toast('No se pudo guardar. Revisa tu conexión y vuelve a intentarlo.', true);
      });
    }, wait);
  }

  function move(index: number, step: number) {
    const order = [...prefs.menuOrder];
    const [item] = order.splice(index, 1);
    if (!item) return;
    order.splice(index + step, 0, item);
    update({ menuOrder: order });
  }

  return (
    <>
      <fieldset className="nl-card p-5">
        <legend className="sr-only">Tema de color</legend>
        <h2 className="mb-4 text-sm font-bold">Tema de color</h2>
        <div className="flex flex-wrap gap-2.5">
          {THEMES.map((t) => (
            <label key={t.id} className="chip">
              <input type="radio" name="theme" className="sr-only" checked={prefs.theme === t.id} onChange={() => update({ theme: t.id })} />
              <span className="size-3.5 rounded-full" style={{ background: t.accent }} />
              {t.name}
            </label>
          ))}
          <label className="chip" data-selected={prefs.theme === 'personalizado'}>
            <input
              type="color"
              className="size-5 cursor-pointer rounded"
              value={prefs.customColor}
              onClick={() => prefs.theme !== 'personalizado' && update({ theme: 'personalizado' })}
              onChange={(e) => update({ theme: 'personalizado', customColor: e.target.value }, 500)}
            />
            Color propio
          </label>
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="nl-card nl-label p-5">
          Animaciones
          <select className="nl-input" value={prefs.anim} onChange={(e) => update({ anim: e.target.value as Preferences['anim'] })}>
            {ANIMATIONS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="nl-card nl-label p-5">
          Fondo decorativo
          <select className="nl-input" value={prefs.motif} onChange={(e) => update({ motif: e.target.value as Preferences['motif'] })}>
            {MOTIFS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="nl-card p-5">
        <h2 className="mb-4 text-sm font-bold">Orden del menú</h2>
        <ol className="grid gap-2">
          {prefs.menuOrder.map((id, i) => {
            const name = modules.find((m) => m.id === id)?.name;
            const Icon = MODULE_ICONS[id];
            return (
              <li key={id} className="nl-inset flex items-center gap-2 py-1.5">
                <Icon size={17} className="text-accent" aria-hidden />
                <span className="flex-1 text-sm font-medium">{name}</span>
                <button className="icon-button" aria-label={`Subir ${name}`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp size={16} aria-hidden />
                </button>
                <button
                  className="icon-button"
                  aria-label={`Bajar ${name}`}
                  disabled={i === prefs.menuOrder.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown size={16} aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
