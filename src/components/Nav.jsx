import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { House, ReceiptText, CreditCard, Target, Milestone, Settings, Plus, PanelLeftClose, PanelLeftOpen, Eye, EyeOff } from 'lucide-react'
import { Brand, SyncStatus } from './ui'
import { ld, sv } from '../finance'

export const TABS = [
  { id: 'resumen',     label: 'Inicio',      Icon: House },
  { id: 'movimientos', label: 'Movimientos', Icon: ReceiptText },
  { id: 'tarjeta',     label: 'Tarjeta',     Icon: CreditCard },
  { id: 'presupuesto', label: 'Presupuesto', Icon: Target },
  { id: 'metas',       label: 'Planes',      Icon: Milestone },   // plan de ahorro (metas) y plan de pagos (deudas propias)
  { id: 'ajustes',     label: 'Ajustes',     Icon: Settings },   // en móvil se abre desde el avatar de arriba
]

// ─── Contraer y abrir la barra lateral con movimiento ───
// El diseño cambia una sola vez (como antes) y el paso de una forma a la otra se anima solo con transform y
// opacidad (FLIP): el navegador lo mueve sin volver a diseñar ni dibujar la página en cada cuadro, así va fluido
// aun sin GPU. El borde de la barra y el contenido se deslizan juntos; los íconos van de su lugar viejo al nuevo;
// lo que cambia de forma se funde (una copia de la forma vieja se apaga encima, recortada por el borde).
const CLS = { resumen: 'first', movimientos: 'first', presupuesto: 'wide-only', ajustes: 'only-wide' }

const SLIDE = '.nav-brand > :first-child, .nav-fold, .nav-ico svg'
const FADE = '.nav-brand span, .nav-add, .nav-lbl, .nav-ind, .nav-foot'
const T = 400, EASE = 'cubic-bezier(.22,1,.36,1)'   // la curva de --snap: asienta sin rebotar
let folding = null

function foldNav(nav, apply) {
  const box = el => el.getBoundingClientRect()
  const app = nav.parentElement, view = app.querySelector('.main .view')
  // dónde se ve todo ahora (si se toca a mitad de camino, sigue desde ahí)
  const from = [...nav.querySelectorAll(SLIDE)].map(box)
  const edge = box(nav).right + (parseFloat(getComputedStyle(nav, '::before').translate) || 0)
  const w0 = nav.offsetWidth, v0 = view && box(view).left
  const o0 = folding ? +getComputedStyle(nav.querySelector('.nav-lbl')).opacity : 1   // lo que iba apareciendo sigue desde ahí
  folding?.stop()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return apply()
  const ghost = nav.cloneNode(true)
  app.classList.add('folding')
  apply()

  const to = [...nav.querySelectorAll(SLIDE)], toBox = to.map(box), d = edge - box(nav).right, vd = view ? v0 - box(view).left : 0
  const anims = [], run = (el, kf, o) => anims.push(el.animate(kf, { duration: T, easing: EASE, ...o }))
  const wrap = document.createElement('div')
  wrap.className = 'nav-ghost'; wrap.inert = true; wrap.setAttribute('aria-hidden', 'true'); wrap.style.width = edge + 'px'
  ghost.removeAttribute('aria-label'); ghost.style.width = w0 + 'px'
  ghost.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'))
  wrap.append(ghost); document.body.append(wrap)

  if (d > 0) {          // contraer: el borde se cierra y recorta la forma vieja mientras se apaga
    run(nav, { translate: [`${d}px`, '0'] }, { pseudoElement: '::before' })
    run(wrap, { translate: ['0', `${-d}px`] }); run(ghost, { translate: ['0', `${d}px`] })
  } else if (d < 0) {   // abrir: el borde se abre y va descubriendo la barra nueva, que no se mueve
    nav.style.overflow = 'clip'
    run(nav, { translate: [`${d}px`, '0'] })
    for (const el of nav.children) run(el, { translate: [`${-d}px`, '0'] })
  }
  if (vd) { app.style.overflowX = 'clip'; run(view, { translate: [`${vd}px`, '0'] }) }   // recorta solo lo que se sale por la derecha (sin barra de desplazamiento)
  to.forEach((el, i) => {
    const a = from[i], b = toBox[i]
    if (!a?.width || !b.width) return
    // con transform y no con translate/scale: en un SVG esas dos no van al compositor y se recalculan en cada cuadro
    run(el, { transform: [`translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`, 'none'] })
  })
  for (const el of nav.querySelectorAll(FADE)) if (el.getClientRects().length) run(el, { opacity: [0, 1] }, { duration: T * .6, delay: T * .2, easing: 'ease-out', fill: 'backwards' })
  run(wrap, { opacity: [o0, 0] }, { duration: T * .45, easing: 'ease-out', fill: 'forwards' })

  const stop = () => { anims.forEach(a => a.cancel()); wrap.remove(); nav.style.overflow = ''; app.style.overflowX = ''; app.classList.remove('folding') }
  folding = { stop }
  Promise.all(anims.map(a => a.finished)).then(() => { if (folding?.stop === stop) { stop(); folding = null } }, () => {})
}

/** Una sola barra que cambia de forma: inferior con «Registrar» al centro (móvil), riel (tablet) o lateral (PC).
 *  Los botones son los mismos en todas las pestañas: nada aparece ni desaparece al cambiar de sección. */
export default function Nav({ active, onChange, onAdd, hidden, onToggleHidden, sync, onRetry, brandShare }) {
  const ref = useRef(null)
  // En PC la barra lateral se puede contraer al riel de iconos (el mismo de la tablet). Se recuerda en este navegador.
  const [mini, setMiniState] = useState(() => ld('mf_nav_mini', false))
  const setMini = v => {
    const apply = () => { flushSync(() => setMiniState(v)); sv('mf_nav_mini', v) }
    if (ref.current && matchMedia('(min-width:1080px)').matches) foldNav(ref.current, apply)
    else apply()
  }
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

  // Atajos de teclado: 1–6 cambian de sección, N registra, / busca, H oculta las cifras, [ contrae la barra (Esc cierra
  // cualquier hoja: lo da el <dialog>). Nada de esto corre mientras escribes o con una hoja abierta.
  const keys = useRef({})
  keys.current = { onChange, onAdd, onToggleHidden }
  useEffect(() => {
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input, textarea, select, [contenteditable], dialog[open]')) return
      const k = e.key.toLowerCase(), { onChange, onAdd, onToggleHidden } = keys.current
      if (k === '[' && matchMedia('(min-width:1080px)').matches) return setMini(!miniRef.current)
      if (k === 'n') { e.preventDefault(); return onAdd() }
      if (k === 'h') return onToggleHidden()
      if (k === '/') { e.preventDefault(); onChange('movimientos'); return requestAnimationFrame(() => document.getElementById('search')?.focus()) }
      const t = TABS[Number(e.key) - 1]
      if (t) onChange(t.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <nav className={`nav ${mini ? 'mini' : ''}`} ref={ref} aria-label="Principal">
      <div className="nav-brand"><Brand share={brandShare} /><span><b>Mis Finanzas</b><small><SyncStatus sync={sync} onRetry={onRetry} /></small></span>
        <button type="button" className="icon-btn nav-fold" onClick={() => setMini(!mini)} aria-expanded={!mini}
          aria-label={mini ? 'Expandir el menú' : 'Contraer el menú'} title={`${mini ? 'Expandir' : 'Contraer'} el menú  [`}>
          {mini ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
        </button>
      </div>
      <div className="nav-add">
        <button className="btn-add" onClick={onAdd} aria-label="Registrar" title="Registrar  N" aria-keyshortcuts="N"><Plus aria-hidden="true" /><span className="nav-add-label" aria-hidden="true">Registrar</span></button>
      </div>
      {TABS.map(({ id, label, Icon }, i) => (
        // En el celular Presupuesto se abre desde Movimientos (la barra queda con 4 destinos y Registrar al centro)
        // El atajo (1–6) va en el aviso al pasar el mouse, no como un número pegado a cada botón
        <button key={id} className={`nav-item ${CLS[id] || ''} ${id === 'movimientos' && active === 'presupuesto' ? 'also-current' : ''}`} title={`${label} · tecla ${i + 1}`}
          aria-current={active === id ? 'page' : undefined} aria-keyshortcuts={String(i + 1)}
          onClick={() => (active === id ? window.scrollTo({ top: 0, behavior: 'smooth' }) : onChange(id))}>
          <span className="nav-ico"><Icon aria-hidden="true" /></span>
          <span className="nav-lbl">{label}</span>
        </button>
      ))}
      <i className="nav-ind" aria-hidden="true" />
      {/* Abajo solo lo de la barra: ocultar cifras. Lo libre por día vive en Inicio; el guardado, bajo el nombre. */}
      <div className="nav-foot">
        <button type="button" className="nav-item nav-eye" onClick={onToggleHidden} aria-pressed={hidden} aria-keyshortcuts="H" title={`${hidden ? 'Mostrar' : 'Ocultar'} las cifras · tecla H`}>
          <span className="nav-ico">{hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</span>
          <span className="nav-lbl">{hidden ? 'Mostrar cifras' : 'Ocultar cifras'}</span>
        </button>
        <SyncStatus sync={sync} onRetry={onRetry} />
      </div>

    </nav>
  )
}
