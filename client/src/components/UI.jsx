import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Moon, Sun, X } from 'lucide-react'

export function Brand() {
  return (
    <span className="brand">
      <img src="/favicon.svg" width="37" height="37" alt="" />
      Studyflow
    </span>
  )
}

export function IconButton({ label, children, className = '', ...props }) {
  return (
    <button type="button" title={label} aria-label={label} className={'icon ' + className} {...props}>
      {children}
    </button>
  )
}

export function ThemeButton({ theme, toggleTheme }) {
  return (
    <IconButton label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'} onClick={toggleTheme}>
      {theme === 'dark' ? <Sun /> : <Moon />}
    </IconButton>
  )
}

export function Modal({ title, close, children, className = '', busy }) {
  const ref = useRef(null)
  const [leaving, leave] = useState(false)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    dialog.querySelector('[data-focus]')?.focus()
    return () => dialog.close()
  }, [])
  function dismiss() {
    if (!busy) leave(true)
  }
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={className + (leaving ? ' leaving' : '')}
      onAnimationEnd={(e) => {
        if (leaving && e.target === ref.current) close()
      }}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss()
      }}
    >
      <div className="dialog-body">
        <div className="between">
          <h2>{title}</h2>
          <IconButton label="Close" disabled={busy} onClick={dismiss}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}

// Native popovers stay above scrollable panels and dismiss on Escape or outside click.
export function Menu({ label, trigger, children, className = 'icon', disabled }) {
  const id = useId()
  const button = useRef(null),
    panel = useRef(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const el = panel.current
    const close = () => el.hidePopover()
    const scroll = (e) => {
      if (!el.contains(e.target)) close()
    }
    window.addEventListener('resize', close)
    document.addEventListener('scroll', scroll, true)
    return () => {
      window.removeEventListener('resize', close)
      document.removeEventListener('scroll', scroll, true)
    }
  }, [open])
  function toggle(event) {
    event.preventDefault()
    const el = panel.current
    if (el.matches(':popover-open')) return el.hidePopover()
    el.style.maxHeight = ''
    el.showPopover({ source: button.current })
    const box = button.current.getBoundingClientRect()
    const below = innerHeight - box.bottom
    const above = below < el.offsetHeight + 14 && box.top > below
    el.style.maxHeight = Math.max(60, (above ? box.top : below) - 16) + 'px'
    el.style.top = (above ? box.top - el.offsetHeight - 6 : box.bottom + 6) + 'px'
    el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, box.right - el.offsetWidth)) + 'px'
    el.querySelector('[aria-pressed="true"], button')?.focus({ preventScroll: true })
  }
  return (
    <>
      <button
        ref={button}
        popoverTarget={id}
        type="button"
        className={className}
        title={label}
        aria-label={label}
        disabled={disabled}
        aria-expanded={open}
        onClick={toggle}
      >
        {trigger}
      </button>
      <div
        popover="auto"
        id={id}
        className="popover"
        ref={panel}
        onToggle={(e) => setOpen(e.newState === 'open')}
        onClick={(e) => {
          if (e.target.closest('button')) {
            panel.current.hidePopover()
            button.current.focus({ preventScroll: true })
          }
        }}
        onBlur={(e) => {
          if (
            e.relatedTarget &&
            !e.currentTarget.contains(e.relatedTarget) &&
            e.relatedTarget !== button.current
          )
            panel.current.hidePopover()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            panel.current.hidePopover()
            button.current.focus()
          }
          if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
          e.preventDefault()
          const items = [...panel.current.querySelectorAll('button:enabled')]
          items[
            (items.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + items.length) %
              items.length
          ]?.focus()
        }}
      >
        {children}
      </div>
    </>
  )
}

export function Select({ label, value, options, change, icon, className = 'select', disabled }) {
  return (
    <Menu
      label={label + ' · ' + options[value]}
      disabled={disabled}
      className={className}
      trigger={
        <>
          {icon}
          {options[value]}
          <ChevronDown size={15} />
        </>
      }
    >
      {Object.entries(options).map(([key, text]) => (
        <button type="button" key={key} aria-pressed={value === key} onClick={() => change(key)}>
          {text}
          {value === key && <Check size={16} />}
        </button>
      ))}
    </Menu>
  )
}

export function Empty({ icon: Icon, title, children, action, label }) {
  return (
    <div className="empty">
      <span className="tile">
        <Icon />
      </span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action && (
        <button className="link" onClick={action}>
          {label}
        </button>
      )}
    </div>
  )
}
