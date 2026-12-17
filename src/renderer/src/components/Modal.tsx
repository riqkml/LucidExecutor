import { useEffect, useRef, useState, type JSX } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { useStore } from '../store'

/** Renders confirm/prompt dialogs requested through `askConfirm` / `askPrompt`. */
export function ModalHost(): JSX.Element | null {
  const modal = useStore((s) => s.modal)
  const resolveModal = useStore((s) => s.resolveModal)
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)
  const confirmRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!modal) return
    setValue(modal.initialValue ?? '')
    const timer = setTimeout(() => {
      if (modal.kind === 'prompt') {
        inputRef.current?.focus()
        inputRef.current?.select()
      } else {
        confirmRef.current?.focus()
      }
    }, 30)
    return () => clearTimeout(timer)
  }, [modal])

  useEffect(() => {
    if (!modal) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        resolveModal(modal.kind === 'prompt' ? null : false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [modal, resolveModal])

  if (!modal) return null

  const cancel = (): void => resolveModal(modal.kind === 'prompt' ? null : false)
  const confirm = (): void => {
    if (modal.kind === 'prompt') {
      const trimmed = value.trim()
      if (!trimmed) return
      resolveModal(trimmed)
    } else {
      resolveModal(true)
    }
  }

  return (
    <div
      className="anim-fade fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-6 backdrop-blur-[3px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) cancel()
      }}
      data-testid="modal-backdrop"
    >
      <form
        className="anim-pop panel w-[430px] max-w-full overflow-hidden shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]"
        onSubmit={(event) => {
          event.preventDefault()
          confirm()
        }}
        role="dialog"
        aria-modal="true"
        aria-label={modal.title}
        data-testid="modal"
      >
        <div className="flex items-start gap-3 px-5 pt-5">
          {modal.danger ? (
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-red-400/25 bg-red-400/10 text-red-300">
              <AlertTriangle size={15} />
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold text-ink" data-testid="modal-title">
              {modal.title}
            </div>
            {modal.message ? <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-dim">{modal.message}</p> : null}
          </div>
          <button type="button" className="icon-btn -mr-1.5 -mt-1" onClick={cancel} aria-label="Close dialog">
            <X size={15} />
          </button>
        </div>

        {modal.kind === 'prompt' ? (
          <div className="px-5 pt-4">
            {modal.inputLabel ? <label className="label mb-1.5 block text-[10.5px]">{modal.inputLabel}</label> : null}
            <input
              ref={inputRef}
              className="input"
              value={value}
              placeholder={modal.placeholder}
              onChange={(event) => setValue(event.target.value)}
              maxLength={120}
              spellCheck={false}
              data-testid="modal-input"
            />
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-line bg-app/40 px-5 py-3.5">
          <button type="button" className="btn btn-ghost" onClick={cancel}>
            {modal.cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="submit"
            className={`btn ${modal.danger ? 'btn-danger' : 'btn-primary'}`}
            disabled={modal.kind === 'prompt' && value.trim().length === 0}
            data-testid="modal-confirm"
          >
            {modal.confirmLabel}
          </button>
        </div>
      </form>
    </div>
  )
}
