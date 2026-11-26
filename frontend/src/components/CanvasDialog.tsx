import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
export function CanvasDialog({ title, children, onClose, busy = false, wide = false }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean; wide?: boolean }) {
 const ref = useRef<HTMLDialogElement>(null), id = useId();
 useEffect(() => { const previous = document.activeElement as HTMLElement | null, element = ref.current!; element.showModal(); const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { element.close(); document.body.style.overflow = overflow; previous?.focus(); }; }, []);
 return <dialog ref={ref} className={`project-dialog canvas-dialog ${wide ? 'canvas-dialog--wide' : ''}`} aria-labelledby={id} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}><header><h2 id={id}>{title}</h2><button type="button" className="icon-button" disabled={busy} aria-label="Close dialog" onClick={onClose}><X size={20} /></button></header>{children}</dialog>;
}
