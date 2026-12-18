import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { CloudCheck, CloudOff, Eye, EyeOff, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import { fmt, isHidden } from '../finance'

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Logo «Corte»: la cuenta partida en dos. La parte grande la pagas tú; la que se aparta es de otros.
 *  `share` (0,15–0,6) es la parte de otros: en la app sigue el ciclo abierto de la tarjeta. */
export function Brand({ size = 34, share = 0.36 }) {
  const id = 'bm' + useId().replace(/:/g, '')      // id único: dos logos con el mismo id rompen el degradado si uno está oculto
  const x = 7 + 40 * (1 - Math.min(Math.max(share || 0, 0.15), 0.6)), cl = x.toFixed(2), cr = (x + 10).toFixed(2)
  const notch = 'A6.2 6.2 0 0 0'                     // muesca de la perforación, centrada en el corte
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6c970"/><stop offset="1" stopColor="#d4912b"/></linearGradient></defs>
      <rect width="64" height="64" rx="18" fill={`url(#${id})`}/>
      <path fill="#1b1305" d={`M12 17H${cl}V28.33${notch} ${cl} 35.67V47H12a5 5 0 0 1-5-5V22a5 5 0 0 1 5-5z`}/>
      <path fill="#1b1305" fillOpacity=".42" d={`M${cr} 17H52a5 5 0 0 1 5 5v20a5 5 0 0 1-5 5H${cr}V35.67${notch} ${cr} 28.33z`}/>
    </svg>
  )
}

/** Foto de la cuenta o, si no hay (o no carga), la inicial sobre latón. */
export function Avatar({ user, size = 36 }) {
  const [failed, setFailed] = useState(false)
  const s = { width: size, height: size, fontSize: Math.round(size * .42) }
  return user.image && !failed
    ? <img className="avatar-img" src={user.image} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} style={s} />
    : <span className="avatar-img grad-brass" style={s} aria-hidden="true">{(user.name || user.email || '?').trim().charAt(0).toUpperCase()}</span>
}

/** Número que "rueda" hasta su nuevo valor (easeOutQuart). Al entrar a la pantalla ya está quieto en su valor:
 *  solo se mueve cuando cambia por algo que hiciste, que es cuando el movimiento dice algo. */
export function useCountUp(target, ms = 900) {
  const [v, setV] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    if (reduced()) { setV(target); from.current = target; return }
    const a = from.current, t0 = performance.now()
    let raf
    const tick = t => {
      const p = Math.min((t - t0) / ms, 1)
      const cur = a + (target - a) * (1 - Math.pow(1 - p, 4))
      from.current = cur
      setV(cur)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

export function Money({ value, signed = false, className = '' }) {
  const v = useCountUp(value)
  // cuando el valor cambia por algo que hiciste, el número brilla un instante (no al entrar a la pantalla)
  const prev = useRef(value)
  const [tick, setTick] = useState(0)
  useEffect(() => { if (prev.current !== value) { prev.current = value; setTick(t => t + 1) } }, [value])
  if (isHidden()) return <span className={`num ${className}`}>{fmt(0)}</span>   // modo discreto: ni el signo se ve
  const sign = v < -0.5 ? '−' : signed && v > 0.5 ? '+' : ''
  return <span key={tick} className={`num ${tick ? 'just-changed' : ''} ${className}`}>{sign}{fmt(v)}</span>
}

/** Modo discreto: oculta todas las cifras de la app ($ •••••). Atajo H en el teclado. */
export function EyeButton({ hidden, onToggle }) {
  return (
    <button type="button" className="icon-btn eye-btn" onClick={onToggle} aria-pressed={hidden} aria-keyshortcuts="H"
      aria-label={hidden ? 'Mostrar las cifras' : 'Ocultar las cifras'} title={`${hidden ? 'Mostrar' : 'Ocultar'} las cifras  H`}>
      {hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
    </button>
  )
}

const SYNC = {
  saved:   { Icon: CloudCheck, text: 'Todo guardado' },
  saving:  { Icon: LoaderCircle, text: 'Guardando…' },
  offline: { Icon: CloudOff, text: 'Sin internet: se guarda al volver' },
  error:   { Icon: TriangleAlert, text: 'No se pudo guardar' },
}
/** Si lo que anotaste ya está en la nube. Con error, se puede reintentar ahí mismo. */
export function SyncStatus({ sync, onRetry }) {
  const { Icon, text } = SYNC[sync] || SYNC.saved
  return (
    <span className={`sync is-${sync}`} role="status">
      <Icon aria-hidden="true" />{text}
      {sync === 'error' && <button type="button" className="sync-retry" onClick={onRetry}>Reintentar</button>}
    </span>
  )
}


/** Hoja modal nativa (<dialog>): foco atrapado y Esc gratis. Hijos solo montados al abrir → formularios frescos.
 *  En móvil se cierra arrastrándola hacia abajo, y el botón Atrás (Android/navegador) la cierra en vez de salir. */
export function Sheet({ open, onClose, title, children }) {
  const ref = useRef(null)
  const close = useRef(onClose)
  close.current = onClose
  const titleId = useId()
  const drag = useRef(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // Con mouse el cursor va directo al monto. En pantallas táctiles no: abriría el teclado sin pedirlo; se escribe al tocar.
      if (hasMouse()) d.querySelector('[data-af]')?.focus()
      else if (document.activeElement?.matches('input, textarea')) document.activeElement.blur()
    }
    if (!open && d.open) { d.close(); d.style.transform = '' }
  }, [open])

  useEffect(() => {
    if (!open) return
    history.pushState({ sheet: true }, '')
    const onPop = () => close.current()
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      if (history.state?.sheet) history.back()     // cerrada desde la app: quita la entrada que pusimos
    }
  }, [open])

  const onDown = e => {
    if (e.target.closest('button') || matchMedia('(min-width:640px)').matches) return
    drag.current = { y: e.clientY, dy: 0 }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* puntero ya liberado: el arrastre sigue sin captura */ }
    ref.current.style.transition = 'none'
  }
  const onMove = e => {
    const g = drag.current
    if (!g) return
    g.dy = Math.max(0, e.clientY - g.y)
    ref.current.style.transform = `translateY(${g.dy}px)`
  }
  const onUp = () => {
    const g = drag.current
    if (!g) return
    drag.current = null
    const d = ref.current
    d.style.transition = 'transform .3s var(--ease)'
    if (g.dy > 90) close.current()
    else d.style.transform = ''
  }

  return (
    <dialog ref={ref} className="sheet" aria-labelledby={titleId} onClose={onClose}
      onClick={e => { if (e.target === ref.current) onClose() }}>
      {open && (
        <div className="sheet-in">
          <div className="sheet-top" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            <div className="grab" aria-hidden="true" />
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-btn sheet-x" onClick={onClose} aria-label="Cerrar"><X /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}

/** Campo de monto: guarda solo dígitos, muestra miles con puntos (es-CO). */
/** Hay mouse o trackpad (PC). En el celular no se enfoca ningún campo por sí solo, para que no salte el teclado. */
export const hasMouse = () => matchMedia('(pointer: fine)').matches

export function MoneyInput({ value, onChange, autoFocus, id }) {
  const shown = value === '' ? '' : Number(value).toLocaleString('es-CO')
  return (
    <div className="money">
      <span aria-hidden="true">$</span>
      <input id={id} className="input" inputMode="numeric" placeholder="0" data-af={autoFocus ? '' : undefined} autoComplete="off"
        value={shown} onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 12))} />
    </div>
  )
}

export function Empty({ Icon, title, children, action }) {
  return (
    <div className="empty">
      <div className="art" aria-hidden="true"><Icon /></div>
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

/** Píldora que se desliza hasta la opción elegida (pestañas y segmentados). La 1.ª vez se coloca sin animar. */
function useThumb(value) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    let raf = 0
    const place = () => {
      const on = box.querySelector('[aria-selected=true],[aria-pressed=true]')
      box.classList.toggle('has-thumb', !!on)
      // Dentro de una hoja que aún no se abre todo mide 0: se coloca cuando se vea, y recién ahí se activa la animación
      // (si no, la píldora crecía desde 0 con una transición de ancho mientras la hoja subía).
      if (!on || !on.offsetWidth) return
      box.style.setProperty('--tx', on.offsetLeft + 'px')
      box.style.setProperty('--tw', on.offsetWidth + 'px')
      raf ||= requestAnimationFrame(() => box.classList.add('thumb-ready'))
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(box)
    box.querySelectorAll('button').forEach(b => ro.observe(b))
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [value])
  return ref
}

export function Seg({ value, onChange, options, full, label }) {
  const ref = useThumb(value)
  return (
    <div ref={ref} className={`seg ${full ? 'full' : ''}`} role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" className={o.cls || ''} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.Icon && <o.Icon aria-hidden="true" />}{o.label}
        </button>
      ))}
    </div>
  )
}

/** Pestañas (role=tablist): flechas ← → para moverse con teclado. */
export function Tabs({ value, onChange, options, label }) {
  const onKey = e => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const i = (options.findIndex(o => o.value === value) + step + options.length) % options.length
    onChange(options[i].value)
    e.currentTarget.parentElement.children[i]?.focus()
  }
  const ref = useThumb(value)
  return (
    <div ref={ref} className="tabs" role="tablist" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} tabIndex={value === o.value ? 0 : -1}
          onClick={() => onChange(o.value)} onKeyDown={onKey}>
          {o.Icon && <o.Icon aria-hidden="true" />}{o.label}{o.badge}
        </button>
      ))}
    </div>
  )
}
