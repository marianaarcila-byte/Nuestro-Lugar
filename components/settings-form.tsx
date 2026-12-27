'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState, useTransition } from 'react';
import { savePreferences } from '@/app/actions';
import type { Module } from '@/lib/modules';
import { MOTIFS, THEMES, type Preferences } from '@/lib/preferences';
import { MOTIF_ICONS } from './icons';

export function SettingsForm({ initial, modules }: { initial: Preferences; modules: Module[] }) {
  const [prefs, setPrefs] = useState<Preferences>({ ...initial, menuOrder: modules.map((m) => m.id) });
  const [status, setStatus] = useState<'' | 'ok' | 'error'>('');
  const [pending, startTransition] = useTransition();

  function update(change: Partial<Preferences>) {
    const next = { ...prefs, ...change };
    setPrefs(next);
    setStatus('');
    startTransition(async () => {
      const result = await savePreferences(next).catch(() => ({ ok: false }));
      setStatus(result.ok ? 'ok' : 'error');
    });
  }

  function move(index: number, step: number) {
    const order = [...prefs.menuOrder];
    const [item] = order.splice(index, 1);
    if (!item) return;
    order.splice(index + step, 0, item);
    update({ menuOrder: order });
  }

  return (
    <div className="settings">
      <fieldset>
        <legend>Tema</legend>
        <div className="choices">
          {THEMES.map((t) => (
            <label key={t.id} className="choice">
              <input type="radio" name="theme" checked={prefs.theme === t.id} onChange={() => update({ theme: t.id })} />
              {t.name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Motivo y color</legend>
        <div className="choices">
          {MOTIFS.map((m) => {
            const Icon = MOTIF_ICONS[m.id];
            return (
              <label key={m.id} className="choice" data-motif={m.id}>
                <input type="radio" name="motif" checked={prefs.motif === m.id} onChange={() => update({ motif: m.id })} />
                <Icon size={20} aria-hidden className="motif-icon" />
                {m.name}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend>Movimiento</legend>
        <label className="switch">
          <input
            type="checkbox"
            role="switch"
            checked={prefs.animations}
            onChange={(e) => update({ animations: e.target.checked })}
          />
          Mostrar animaciones
        </label>
      </fieldset>

      <fieldset>
        <legend>Orden del menú</legend>
        <ol className="order">
          {prefs.menuOrder.map((id, i) => {
            const name = modules.find((m) => m.id === id)?.name;
            return (
              <li key={id}>
                <span>{name}</span>
                <button className="icon-button" aria-label={`Subir ${name}`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp size={18} aria-hidden />
                </button>
                <button
                  className="icon-button"
                  aria-label={`Bajar ${name}`}
                  disabled={i === prefs.menuOrder.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown size={18} aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
      </fieldset>

      <p role="status" className={status === 'error' ? 'error' : 'muted'}>
        {pending
          ? 'Guardando…'
          : status === 'ok'
            ? 'Cambios guardados'
            : status === 'error'
              ? 'No se pudo guardar. Revisa tu conexión y vuelve a intentarlo.'
              : ''}
      </p>
    </div>
  );
}
