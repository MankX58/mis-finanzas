import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Sheet, hasMouse } from './ui'

export const fold = w => (w || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Filtros a la vista, como en las apps de bancos: cada botón muestra su valor y abre su lista.
 *  En el PC la lista es un menú bajo su botón; en el celular, una hoja desde abajo.
 *  filters: [{ id, on, label, dot, Icon, aria }] (sin label = solo ícono) · title: { [id]: título de la hoja }
 *  children(id, close): el contenido de la lista abierta. */
export function FilterChips({ filters, title, children }) {
  const [pick, setPick] = useState(null)   // { id, anchor, wide }
  const menuRef = useRef(null), closedAt = useRef({})
  const openPick = (id, anchor) => {
    // el clic que cerró el menú (tocando su propio botón) no lo vuelve a abrir
    if (pick?.id === id || (closedAt.current.id === id && Date.now() - closedAt.current.t < 300)) return setPick(null)
    setPick({ id, anchor, wide: matchMedia('(min-width:640px)').matches })
  }
  useLayoutEffect(() => {
    const m = menuRef.current
    if (!pick?.wide || !m) return
    m.showPopover()   // capa superior nativa: se cierra sola al hacer clic afuera o con Esc
    const place = () => {
      const a = pick.anchor.getBoundingClientRect()
      m.style.top = a.bottom + 6 + 'px'
      m.style.maxHeight = Math.max(200, Math.min(520, innerHeight - a.bottom - 18)) + 'px'   // nunca se sale por abajo
      m.style.left = Math.max(8, Math.min(a.left, innerWidth - m.offsetWidth - 8)) + 'px'
    }
    place()
    // Con teclado, como cualquier menú: entra en la opción marcada, ↑ ↓ Inicio Fin se mueven, Enter elige, Esc cierra
    if (!m.querySelector('input')) m.querySelector('[aria-checked=true]')?.focus()
    const onKey = e => {
      const opts = [...m.querySelectorAll('[role=radio]')], i = opts.indexOf(document.activeElement)
      const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? opts.length - 1 : i - 1, Home: 0, End: opts.length - 1 }[e.key]
      if (to === undefined || !opts.length) return
      e.preventDefault()
      opts[(to + opts.length) % opts.length].focus()
    }
    const onToggle = e => {
      if (e.newState !== 'closed') return
      closedAt.current = { id: pick.id, t: Date.now() }
      if (m.contains(document.activeElement) || document.activeElement === document.body) pick.anchor.focus()   // el foco vuelve a su botón
      setPick(null)
    }
    const shut = () => m.matches(':popover-open') && m.hidePopover()
    m.addEventListener('keydown', onKey)
    m.addEventListener('toggle', onToggle)
    addEventListener('resize', shut)
    addEventListener('scroll', place, { passive: true })
    return () => { m.removeEventListener('keydown', onKey); m.removeEventListener('toggle', onToggle); removeEventListener('resize', shut); removeEventListener('scroll', place) }
  }, [pick])

  return (
    <>
      <div className="fchips" role="group" aria-label="Filtros">
        {filters.map(({ id, on, label, dot, Icon, aria }) => (
          <button key={id} type="button" className={`chip fchip ${label ? '' : 'is-icon'}`} aria-pressed={on} aria-haspopup="dialog" onClick={e => openPick(id, e.currentTarget)} aria-label={label ? undefined : aria} title={aria}>
            {Icon && <Icon aria-hidden="true" />}{dot && <i className="dot" style={{ background: dot }} aria-hidden="true" />}{label && <span className="fchip-l">{label}</span>}{label && <ChevronDown className="fchip-v" aria-hidden="true" />}
          </button>
        ))}
      </div>
      {pick?.wide && <div ref={menuRef} popover="auto" className="fmenu">{children(pick.id, () => { pick.anchor.focus(); setPick(null) })}</div>}
      <Sheet open={!!pick && !pick.wide} onClose={() => setPick(null)} title={title[pick?.id]}>
        {pick && !pick.wide && children(pick.id, () => setPick(null))}
      </Sheet>
    </>
  )
}

/** Lista de una sola elección con ✓: cada opción dice qué hay detrás (sub y monto).
 *  Con muchas opciones (decenas de personas o categorías): buscador fijo arriba, y las vacías se juntan al final
 *  en «Ver N más» para que lo que sí tiene movimientos quede a la mano.
 *  items: [{ v, l, sub, amt, Icon, color, cls, empty }] · la opción v === '' («Todas») se esconde al buscar. */
export function OptionList({ label, items, value, onPick, search, empty, children }) {
  const [qc, setQc] = useState('')
  const [all, setAll] = useState(false)
  const f = fold(qc)
  const found = f ? items.filter(o => o.v !== '' && fold(o.l).includes(f)) : items
  const many = items.length > 9
  const folded = many && !f && !all ? found.filter(o => o.empty && o.v !== value) : []
  const shown = folded.length > 1 ? found.filter(o => !folded.includes(o)) : found
  return (
    <div className="filters picker">
      {search && many && (
        <label className="search picker-search">
          <Search aria-hidden="true" />
          <input className="input" type="search" placeholder={search} value={qc} onChange={e => setQc(e.target.value)} autoFocus={hasMouse()} aria-label={search} />
        </label>
      )}
      <ul className="set-rows" role="radiogroup" aria-label={label}>
        {shown.map(({ v, l, sub, amt, Icon, color, cls }) => (
          <li key={v}><button type="button" className="set-row opt" role="radio" aria-checked={value === v} onClick={() => onPick(v)}>
            <span className={`opt-ico ${cls || ''}`} style={color ? { '--c': color } : undefined} aria-hidden="true">{Icon ? <Icon /> : <i />}</span>
            <span className="set-row-txt"><b>{l}</b>{sub && <small>{sub}</small>}</span>
            {amt && <span className="num opt-amt">{amt}</span>}
            <Check className={`set-check ${value === v ? '' : 'off'}`} aria-hidden="true" />
          </button></li>
        ))}
        {!shown.length && <li className="opt-none">Nada se llama así.</li>}
      </ul>
      {folded.length > 1 && (
        <button type="button" className="btn btn-ghost btn-sm opt-more" onClick={() => setAll(true)}>
          Ver {folded.length} más{empty ? ` ${empty}` : ''}<ChevronDown aria-hidden="true" />
        </button>
      )}
      {children}
    </div>
  )
}
