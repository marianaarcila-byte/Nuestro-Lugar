'use client';

import { X } from 'lucide-react';
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

type Toast = { id: number; text: string; error: boolean };
const ToastContext = createContext<(text: string, error?: boolean) => void>(() => {});

/** Muestra un aviso breve: `const toast = useToast(); toast('Guardado')`. */
export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const show = useCallback((text: string, error = false) => setToast({ id: Date.now(), text, error }), []);

  useEffect(() => {
    // Como popover queda por encima de una ventana modal abierta.
    layer.current?.hidePopover();
    if (!toast) return;
    layer.current?.showPopover();
    const timer = setTimeout(() => setToast(null), toast.error ? 6000 : 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div ref={layer} popover="manual" role="status" className="toast">
        {toast && (
          <p key={toast.id} className={`pop rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-lg ${toast.error ? 'bg-danger' : 'bg-main'}`}>
            {toast.text}
          </p>
        )}
      </div>
    </ToastContext>
  );
}

/** Ventana modal. Se monta para abrirla; Escape, la X o tocar afuera llaman a `onClose`. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between border-b border-line py-3 pr-3 pl-5">
          <h2 className="font-bold">{title}</h2>
          <button className="icon-button" aria-label="Cerrar" onClick={onClose}>
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </dialog>
  );
}
