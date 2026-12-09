import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { House, ReceiptText, CreditCard, Target, PiggyBank, Settings, Plus, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Brand, Money } from './ui'
import { ld, sv } from '../finance'

export const TABS = [
  { id: 'resumen',     label: 'Inicio',      Icon: House },
  { id: 'movimientos', label: 'Movimientos', Icon: ReceiptText },
  { id: 'tarjeta',     label: 'Tarjeta',     Icon: CreditCard },
  { id: 'presupuesto', label: 'Presupuesto', Icon: Target },
  { id: 'metas',       label: 'Metas',       Icon: PiggyBank },   // ahorros y deudas propias
  { id: 'ajustes',     label: 'Ajustes',     Icon: Settings },   // en móvil se abre desde el avatar de arriba
]

/** Una sola barra que cambia de forma: inferior con botón flotante (móvil), riel (tablet) o lateral (PC). */
export default function Nav({ active, onChange, onAdd, addLabel, balance, brandShare }) {
  const ref = useRef(null)
  // En PC la barra lateral se puede contraer al riel de iconos (el mismo de la tablet). Se recuerda en este navegador.
  const [mini, setMiniState] = useState(() => ld('mf_nav_mini', false))
  const setMini = v => { setMiniState(v); sv('mf_nav_mini', v) }
  const miniRef = useRef(mini)
  miniRef.current = mini

  // indicador deslizante (solo se ve en la barra lateral de escritorio)
  useLayoutEffect(() => {
    const nav = ref.current
    const place = () => {
      const el = nav.querySelector('.nav-item[aria-current=page]')
      nav.style.setProperty('--ind-o', el && el.offsetWidth ? 1 : 0)
      if (!el || !el.offsetWidth) return
      nav.style.setProperty('--ind-x', el.offsetLeft + 'px')
      nav.style.setProperty('--ind-y', el.offsetTop + 'px')
      nav.style.setProperty('--ind-w', el.offsetWidth + 'px')
      nav.style.setProperty('--ind-h', el.offsetHeight + 'px')
    }
    place()
    window.addEventListener('resize', place)
    document.fonts?.ready.then(place)
    return () => window.removeEventListener('resize', place)
  }, [active, mini])

  // Atajos de teclado en escritorio: 1–6 cambian de sección (igual que Mi semestre); [ contrae o abre la barra
  useEffect(() => {
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input, textarea, select, [contenteditable], dialog[open]')) return
      if (e.key === '[' && matchMedia('(min-width:1080px)').matches) return setMini(!miniRef.current)
      const t = TABS[Number(e.key) - 1]
      if (t) onChange(t.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onChange])

  return (
    <nav className={`nav ${mini ? 'mini' : ''}`} ref={ref} aria-label="Principal">
      <div className="nav-brand"><Brand share={brandShare} /><span><b>Mis Finanzas</b><small>Dinero y tarjeta</small></span>
        <button type="button" className="icon-btn nav-fold" onClick={() => setMini(!mini)} aria-expanded={!mini}
          aria-label={mini ? 'Expandir el menú' : 'Contraer el menú'} title={`${mini ? 'Expandir' : 'Contraer'} el menú  [`}>
          {mini ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
        </button>
      </div>
      <div className="nav-add">
        <button className="btn-add" onClick={onAdd} aria-label={addLabel} title={addLabel}><Plus aria-hidden="true" /><span className="nav-add-label" aria-hidden="true">{addLabel}</span></button>
      </div>
      {TABS.map(({ id, label, Icon }, i) => (
        <button key={id} className={`nav-item ${id === 'ajustes' ? 'only-wide' : ''}`} title={mini ? `${label}  ${i + 1}` : undefined}
          aria-current={active === id ? 'page' : undefined}
          onClick={() => (active === id ? window.scrollTo({ top: 0, behavior: 'smooth' }) : onChange(id))}>
          <span className="nav-ico"><Icon aria-hidden="true" /></span>
          <span className="nav-lbl">{label}</span>
          <kbd className="nav-kbd num" aria-hidden="true">{i + 1}</kbd>
        </button>
      ))}
      <i className="nav-ind" aria-hidden="true" />
      <div className="nav-foot">
        <small>Saldo total</small>
        <b className={`display ${balance >= 0 ? 'pos' : 'neg'}`}><Money value={balance} /></b>
      </div>
    </nav>
  )
}
