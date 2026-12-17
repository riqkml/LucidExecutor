import type { JSX } from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useStore, type Toast } from '../store'

const ICONS: Record<Toast['kind'], JSX.Element> = {
  success: <CheckCircle2 size={15} className="text-emerald-300" />,
  error: <XCircle size={15} className="text-red-300" />,
  warn: <AlertTriangle size={15} className="text-amber-300" />,
  info: <Info size={15} className="text-accent" />
}

const BORDER: Record<Toast['kind'], string> = {
  success: 'border-emerald-400/25',
  error: 'border-red-400/30',
  warn: 'border-amber-400/25',
  info: 'border-line-strong'
}

export function ToastHost(): JSX.Element {
  const toasts = useStore((s) => s.toasts)
  const dismiss = useStore((s) => s.dismissToast)
  return (
    <div className="pointer-events-none fixed bottom-10 right-4 z-[80] flex w-[360px] flex-col items-end gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`anim-pop pointer-events-auto flex w-full items-start gap-2.5 rounded-xl border ${BORDER[toast.kind]} bg-panel/95 px-3.5 py-2.5 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)] backdrop-blur-xl`}
          role="status"
          data-testid="toast"
        >
          <div className="mt-0.5 shrink-0">{ICONS[toast.kind]}</div>
          <div className="min-w-0 flex-1 break-words text-[12.5px] leading-relaxed text-ink">{toast.message}</div>
          <button type="button" className="icon-btn -mr-1.5 -mt-0.5 h-6 w-6 shrink-0" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification">
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  )
}
