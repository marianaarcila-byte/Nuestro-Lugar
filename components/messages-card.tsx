'use client';

import { CornerDownRight, MessageSquareHeart, PenLine, Reply } from 'lucide-react';
import { useState, useTransition } from 'react';
import { sendMessage } from '@/app/actions';
import type { Message } from '@/lib/dashboard';
import { formatDateTime, MESSAGE_MAX } from '@/lib/format';
import { Modal, useToast } from './ui';

type Props = { myId: string; partnerName: string; names: Record<string, string>; messages: Message[] };

export function MessagesCard({ myId, partnerName, names, messages }: Props) {
  const [open, setOpen] = useState<'write' | 'reply' | 'history' | null>(null);
  const latest = messages.find((m) => m.author_id !== myId);
  const original = latest?.reply_to ? messages.find((m) => m.id === latest.reply_to) : undefined;
  const myReply = latest && messages.find((m) => m.author_id === myId && m.reply_to === latest.id);
  const close = () => setOpen(null);

  return (
    <section className="nl-card bg-linear-135 from-accent-soft to-white to-70% p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-white text-accent shadow-sm">
            <MessageSquareHeart size={17} aria-hidden />
          </span>
          <div>
            <h2 className="font-bold">Hoy quiero decirte…</h2>
            <p className="text-xs text-muted">
              {latest ? `Escrito por ${partnerName} · ${formatDateTime(latest.created_at)}` : `Aún no hay mensajes de ${partnerName}`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="nl-btn-primary" onClick={() => setOpen('write')}>
            <PenLine size={15} aria-hidden /> Escribir a {partnerName}
          </button>
          <button className="nl-btn-soft" onClick={() => setOpen('history')}>
            Historial
          </button>
        </div>
      </div>

      {latest ? (
        <>
          {original && <p className="mt-5 line-clamp-1 text-sm text-muted">En respuesta a: “{original.body}”</p>}
          <blockquote className="mt-3 max-w-3xl text-lg leading-relaxed font-medium break-words whitespace-pre-line sm:text-xl">
            “{latest.body}”
          </blockquote>
          {myReply ? (
            <p className="mt-4 flex gap-2 border-t border-line pt-4 text-sm text-muted">
              <CornerDownRight size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              <span className="min-w-0 break-words">
                <strong className="text-main">Tu respuesta:</strong> {myReply.body}
              </span>
            </p>
          ) : (
            <button className="nl-link mt-3" onClick={() => setOpen('reply')}>
              <Reply size={15} aria-hidden /> Responder a este mensaje
            </button>
          )}
        </>
      ) : (
        <p className="mt-5 text-sm text-muted">Escribe tú primero: {partnerName} lo verá la próxima vez que entre.</p>
      )}

      {open === 'write' && (
        <Modal title={`Mensaje para ${partnerName}`} onClose={close}>
          <MessageForm label="Tu mensaje" button="Enviar mensaje" replyTo={null} onClose={close} />
        </Modal>
      )}
      {open === 'reply' && latest && (
        <Modal title={`Responder a ${partnerName}`} onClose={close}>
          <MessageForm label="Tu respuesta" button="Enviar respuesta" replyTo={latest.id} onClose={close} />
        </Modal>
      )}
      {open === 'history' && (
        <Modal title="Historial de mensajes" onClose={close}>
          <ul className="grid gap-3">
            {messages.map((m) => {
              const parent = messages.find((other) => other.id === m.reply_to);
              return (
                <li key={m.id} className="nl-inset">
                  <p className="flex justify-between gap-3 text-xs text-muted">
                    <strong>{names[m.author_id]}</strong>
                    {formatDateTime(m.created_at)}
                  </p>
                  {parent && <p className="mt-1 line-clamp-1 text-xs text-muted">En respuesta a: “{parent.body}”</p>}
                  <p className="mt-1 text-sm break-words whitespace-pre-line">{m.body}</p>
                </li>
              );
            })}
          </ul>
          {messages.length === 0 && <p className="text-sm text-muted">Todavía no se han escrito mensajes.</p>}
        </Modal>
      )}
    </section>
  );
}

type FormProps = { label: string; button: string; replyTo: string | null; onClose: () => void };

function MessageForm({ label, button, replyTo, onClose }: FormProps) {
  const [text, setText] = useState('');
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const toast = useToast();

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setFailed(false);
        startTransition(async () => {
          const { ok } = await sendMessage(text, replyTo).catch(() => ({ ok: false }));
          if (!ok) return setFailed(true);
          toast('Mensaje enviado');
          onClose();
        });
      }}
    >
      <label className="nl-label">
        {label}
        <textarea className="nl-input" rows={4} required autoFocus maxLength={MESSAGE_MAX} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {failed && (
        <p role="alert" className="text-sm text-danger">
          No se pudo enviar. Tu texto sigue aquí: revisa la conexión e intenta otra vez.
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="nl-btn-soft" onClick={onClose}>
          Cancelar
        </button>
        <button className="nl-btn-primary" disabled={pending || !text.trim()}>
          {pending ? 'Enviando…' : button}
        </button>
      </div>
    </form>
  );
}
