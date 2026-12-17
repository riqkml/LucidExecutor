import type { JSX, ReactNode } from 'react'

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
  testId
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
  testId?: string
}): JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="switch focus-ring disabled:cursor-not-allowed disabled:opacity-40"
      data-on={checked}
    />
  )
}

export function SectionHeading({
  title,
  description,
  right
}: {
  title: string
  description?: string
  right?: ReactNode
}): JSX.Element {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {description ? <p className="mt-0.5 max-w-2xl text-[12px] leading-relaxed text-mute">{description}</p> : null}
      </div>
      {right}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
}): JSX.Element {
  return (
    <div className="anim-fade flex h-full flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-raised text-dim shadow-[0_10px_30px_-14px_rgb(var(--accent-rgb)/0.55)]">
        {icon}
      </div>
      <div className="text-[14px] font-semibold text-ink">{title}</div>
      {description ? <div className="mt-1 max-w-sm text-[12px] leading-relaxed text-mute">{description}</div> : null}
      {action ? <div className="mt-4 flex items-center gap-2">{action}</div> : null}
    </div>
  )
}

export function SettingRow({
  title,
  description,
  children
}: {
  title: string
  description?: string
  children: ReactNode
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line px-5 py-3.5 last:border-b-0">
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-ink">{title}</div>
        {description ? <div className="mt-0.5 text-[11.5px] leading-relaxed text-mute">{description}</div> : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">{children}</div>
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange
}: {
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (next: T) => void
}): JSX.Element {
  return (
    <div className="inline-flex rounded-[9px] border border-line bg-app p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`h-[26px] rounded-[7px] px-2.5 text-[12px] font-medium transition-all ${
            value === option.value ? 'bg-active text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]' : 'text-mute hover:text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
