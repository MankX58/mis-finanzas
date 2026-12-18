import { startTransition, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Search, ReceiptText, Target, Check, ChevronDown, ArrowUpDown, ArrowUpRight, ArrowDownRight, Layers, CalendarDays, CalendarSearch, CalendarArrowDown, CalendarArrowUp, ArrowDownWideNarrow, ArrowUpNarrowWide, X, Wallet, Download } from 'lucide-react'
import MonthHead, { MonthSwitch } from '../components/MonthHead'
import TxRow, { TransferRow } from '../components/TxRow'
import OwedPanel from '../components/Owed'
import { Empty, Sheet, Tabs, hasMouse } from '../components/ui'
import { ExportSheet } from '../components/Sheets'
import { CARD_CAT, fmt, fmtSigned, dayLabel, monthTitle, monthName, thisMonth, shiftMonth, owedBy, ld, sv, totalOf } from '../finance'

const PAGE = 40, ANIM = 12
const SORTS = [['fecha', 'Más recientes'], ['antiguos', 'Más antiguos'], ['monto', 'Monto mayor'], ['menor', 'Monto menor']]
const BY_AMOUNT = { monto: 'Del monto mayor al menor', menor: 'Del monto menor al mayor' }

/** Dos pestañas: la lista de siempre y quién te debe por gastos que pagaste tú. Sin gastos por otros, solo la lista. */
export default function Movimientos({ people = [], card, onSettleAllOwed, onEditOwed, goTo, ...props }) {
  const [tab, setTab] = useState('lista')
  const shown = useDeferredValue(tab)                  // la píldora se mueve ya; la vista nueva se dibuja en pedacitos
  const [owedView, setOwedView] = useState('tx')       // aquí siempre se entra por los gastos normales
  const loans = useMemo(() => owedBy(people, 'tx'), [people])
  const owing = loans.filter(p => p.pending > 0).length
  return (
    <div className="view">
      {/* En el celular Presupuesto no tiene lugar en la barra de abajo: se abre desde aquí como una pantalla dentro de Movimientos */}
      <MonthHead title="Movimientos" sub="Todo lo que entra y sale, día por día.">
        <button className="btn btn-ghost btn-sm narrow-only head-link" onClick={() => goTo('presupuesto')}><Target aria-hidden="true" />Presupuesto</button>
      </MonthHead>
      {loans.length > 0 && (
        <div className="rise">
          <Tabs label="Secciones de movimientos" value={tab} onChange={setTab} options={[
            { value: 'lista', label: 'Todos' },
            { value: 'deben', label: 'Te deben', badge: owing > 0 ? <span className="badge ext-badge" aria-label={`${owing} persona${owing !== 1 ? 's' : ''}`}>{owing}</span> : null },
          ]} />
        </div>
      )}
      {shown === 'deben' && loans.length > 0 ? (
        <div role="tabpanel" aria-label="Te deben">
          <OwedPanel people={people} view={owedView} onView={setOwedView} limit={Infinity} card={card} accounts={props.accounts} getCat={props.getCat}
            onToggle={props.onSettle} onSettleAll={onSettleAllOwed} onEdit={onEditOwed} />
        </div>
      ) : <Lista {...props} />}
    </div>
  )
}

function Lista({ tx, transfers = [], cardTx = [], accounts = [], balances = {}, cats, getCat, filters, setFilters, onEdit, onEditTransfer, onDelete, onSettle, onAdd }) {
  // Filtro abierto: { id, wide, anchor }. En el PC es un menú bajo su botón; en el celular, una hoja desde abajo.
  const [pick, setPick] = useState(null)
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
    m.addEventListener('keydown', onKey)
    const shut = () => m.matches(':popover-open') && m.hidePopover()
    m.addEventListener('toggle', onToggle)
    addEventListener('resize', shut)
    addEventListener('scroll', place, { passive: true })
    return () => { m.removeEventListener('keydown', onKey); m.removeEventListener('toggle', onToggle); removeEventListener('resize', shut); removeEventListener('scroll', place) }
  }, [pick])
  const [exporting, setExporting] = useState(false)
  // Orden: por fecha (agrupado por día) o del monto mayor al menor (una sola lista). Se recuerda en este dispositivo.
  const [sort, setSortState] = useState(() => ld('mf_mov_sort', 'fecha'))
  const setSort = v => { setSortState(v); sv('mf_mov_sort', v) }
  const { q, type, cat, month, acc = '' } = filters
  const set = patch => setFilters(f => ({ ...f, ...patch }))
  const options = [...(type ? cats[type] || [] : [...(cats.income || []), ...(cats.expense || [])]), ...(type !== 'income' && tx.some(t => t.category === CARD_CAT.id) ? [CARD_CAT] : [])]
  const hasAcc = accounts.length > 0
  const accOf = id => accounts.find(a => a.id === id)
  // acc: '' = todas · 'none' = sin cuenta · <id>
  const inAcc = t => !acc || (acc === 'none' ? !accOf(t.account) : t.account === acc)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    const base = [...tx]
      .filter(t => !month || t.date.startsWith(month))
      .filter(t => !type || t.type === type)
      .filter(t => !cat || t.category === cat)
      .filter(inAcc)
      .filter(t => !s || (t.note || '').toLowerCase().includes(s) || (t.who || '').toLowerCase().includes(s) || getCat(t.type, t.category).name.toLowerCase().includes(s))
      .map(t => ({ kind: 'tx', t }))
    // las transferencias solo aparecen cuando no se filtra por tipo ni categoría (no son ingreso ni gasto)
    const moves = type || cat || acc === 'none' ? [] : transfers
      .filter(t => !month || t.date.startsWith(month))
      .filter(t => !acc || t.from === acc || t.to === acc)
      .filter(t => !s || (t.note || 'transferencia').toLowerCase().includes(s))
      .map(t => ({ kind: 'move', t }))
    const dir = sort === 'antiguos' || sort === 'menor' ? -1 : 1
    return [...base, ...moves].sort(BY_AMOUNT[sort]
      ? (a, b) => dir * (b.t.amount - a.t.amount) || b.t.date.localeCompare(a.t.date)
      : (a, b) => dir * (b.t.date.localeCompare(a.t.date) || Number(b.t.id) - Number(a.t.id)))
  }, [tx, transfers, q, type, cat, month, acc, getCat, sort]) // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    if (BY_AMOUNT[sort]) return list.length ? [{ date: '', items: list }] : []
    const g = []
    for (const t of list) {
      const last = g[g.length - 1]
      if (last && last.date === t.t.date) last.items.push(t)
      else g.push({ date: t.t.date, items: [t] })
    }
    return g
  }, [list, sort])

  // Se dibuja por partes: con miles de movimientos, pintar todo de una vez tardaba 20 s en un celular lento.
  // Llegan más filas al acercarse al final (o con el botón); los filtros vuelven a empezar arriba.
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => setLimit(PAGE), [q, type, cat, month, acc, sort])
  const shown = useMemo(() => { let n = 0; return groups.filter(g => (n += g.items.length) - g.items.length < limit) }, [groups, limit])
  const left = list.length - shown.reduce((a, g) => a + g.items.length, 0)
  const moreRef = useRef(null)
  const more = () => startTransition(() => setLimit(l => l + PAGE))   // en pedacitos: no traba el scroll
  useEffect(() => {
    if (!left) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && more(), { rootMargin: '1200px 0px' })
    io.observe(moreRef.current)
    return () => io.disconnect()
  }, [left, shown.length])
  let row = 0   // solo las primeras filas entran con animación

  const txs = list.filter(x => x.kind === 'tx').map(x => x.t)
  const inc = txs.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0)
  const exp = txs.filter(t => t.type === 'expense' && !t.who).reduce((a, t) => a + t.amount, 0)
  const lent = txs.filter(t => t.type === 'expense' && t.who).reduce((a, t) => a + t.amount, 0)
  const filtered = q || type || cat || month || acc
  const total = totalOf(balances)
  const catName = options.find(c => c.id === cat)?.name || [...(cats.income || []), ...(cats.expense || [])].find(c => c.id === cat)?.name

  // Filtros a la vista, como en las apps de bancos: cada uno muestra su valor y abre su propia lista.
  const now = thisMonth(), prev = shiftMonth(now, -1)
  const catObj = cat && options.find(c => c.id === cat)
  const FILTERS = [
    { id: 'sort', on: sort !== 'fecha', label: sort !== 'fecha' ? SORTS.find(x => x[0] === sort)?.[1] : '', Icon: ArrowUpDown, aria: 'Ordenar' },
    { id: 'period', on: !!month, label: !month ? 'Periodo' : month === now ? 'Este mes' : month === prev ? 'Mes pasado' : `${monthName(month).slice(0, 3)} ${month.slice(0, 4)}` },
    { id: 'type', on: !!type, label: type === 'income' ? 'Ingresos' : type === 'expense' ? 'Gastos' : 'Tipo' },
    { id: 'cat', on: !!cat, label: cat ? catName || 'Categoría' : 'Categoría', dot: catObj?.color },
  ]
  // Lo que hay detrás de cada opción (cuántos movimientos y cuánto suman), con los demás filtros puestos.
  const stats = useMemo(() => {
    if (!pick) return null
    const k = pick.id, s0 = q.trim().toLowerCase(), out = {}
    const add = (key, t) => { const o = (out[key] ||= { n: 0, sum: 0 }); o.n++; o.sum += t.amount }
    for (const t of tx) {
      if ((k !== 'period' && month && !t.date.startsWith(month)) || (k !== 'type' && type && t.type !== type) || (k !== 'cat' && cat && t.category !== cat) || !inAcc(t)) continue
      if (s0 && !(t.note || '').toLowerCase().includes(s0) && !(t.who || '').toLowerCase().includes(s0) && !getCat(t.type, t.category).name.toLowerCase().includes(s0)) continue
      add('', t)
      add(k === 'type' ? t.type : k === 'cat' ? t.category : k === 'period' ? t.date.slice(0, 7) : '-', t)
    }
    return out
  }, [pick, tx, q, month, type, cat, acc]) // eslint-disable-line react-hooks/exhaustive-deps
  const clearAll = () => setFilters({ q: '', type: '', cat: '', month: '', acc: '' })

  return (
    <>
      {hasAcc && (
        <div className="accstrip rise" style={{ '--i': 1 }} role="group" aria-label="Filtrar por cuenta">
          <button className="acccard" aria-pressed={!acc} onClick={() => set({ acc: '' })}>
            <span className="acccard-h"><Wallet aria-hidden="true" />Todas</span><b className="num">{fmtSigned(total)}</b>
          </button>
          {accounts.map(a => (
            <button key={a.id} className="acccard" aria-pressed={acc === a.id} onClick={() => set({ acc: acc === a.id ? '' : a.id })} style={{ '--ac': a.color }}>
              <span className="acccard-h"><i className="dot" style={{ background: a.color }} aria-hidden="true" />{a.name}</span>
              <b className={`num ${(balances[a.id] || 0) < 0 ? 'neg' : ''}`}>{fmtSigned(balances[a.id] || 0)}</b>
            </button>
          ))}
          {balances[''] !== 0 && (
            <button className="acccard none" aria-pressed={acc === 'none'} onClick={() => set({ acc: acc === 'none' ? '' : 'none' })}>
              <span className="acccard-h">Sin cuenta</span><b className="num">{fmtSigned(balances[''])}</b>
            </button>
          )}
        </div>
      )}

      <div className="toolbar rise" style={{ '--i': 1 }}>
        <label className="search">
          <Search aria-hidden="true" />
          <input id="search" className="input" type="search" placeholder="Buscar" title="Busca por nota, categoría o persona" value={q} onChange={e => set({ q: e.target.value })} aria-label="Buscar movimientos" aria-keyshortcuts="/" />
        </label>
        <div className="fchips" role="group" aria-label="Filtros">
          {FILTERS.map(({ id, on, label, dot, Icon, aria }) => (
            <button key={id} type="button" className={`chip fchip ${label ? '' : 'is-icon'}`} aria-pressed={on} aria-haspopup="dialog" onClick={e => openPick(id, e.currentTarget)} aria-label={label ? undefined : aria} title={aria}>
              {Icon && <Icon aria-hidden="true" />}{dot && <i className="dot" style={{ background: dot }} aria-hidden="true" />}{label && <span className="fchip-l">{label}</span>}{label && <ChevronDown className="fchip-v" aria-hidden="true" />}
            </button>
          ))}
        </div>
        <button className="btn btn-ghost wide-only" onClick={() => setExporting(true)} aria-haspopup="dialog" aria-label="Exportar a Excel" title="Exportar a Excel">
          <Download aria-hidden="true" /><span className="hide-m">Exportar</span>
        </button>
      </div>

      {filtered && <div className="resultbar rise" style={{ '--i': 3 }}>
        <span>{list.length} movimiento{list.length !== 1 ? 's' : ''}{acc && hasAcc ? ` · ${acc === 'none' ? 'sin cuenta' : accOf(acc)?.name}` : ''}</span>
        <span className="spacer" />
        {inc > 0 && <span className="num pos">+{fmt(inc)}</span>}
        {exp > 0 && <span className="num out">−{fmt(exp)}</span>}
        {lent > 0 && <span className="num ext" title="Pagado por otras personas">−{fmt(lent)} de otros</span>}
        <button className="btn btn-ghost btn-sm" onClick={clearAll}><X aria-hidden="true" />Quitar filtros</button>
      </div>}

      {groups.length === 0 ? (
        <div className="panel"><Empty Icon={ReceiptText} title={filtered ? 'Nada coincide con esa búsqueda' : 'Aquí verás todo lo que entra y sale'}
          action={filtered ? <button className="btn btn-ghost" onClick={clearAll}>Quitar filtros</button> : <button className="btn btn-brass" onClick={onAdd}>Registrar gasto o ingreso</button>}>
          {filtered ? 'Prueba con otra palabra o quita los filtros.' : 'Cada gasto o ingreso que anotes aparece aquí, agrupado por día.'}
        </Empty></div>
      ) : (
        shown.map((g, gi) => {
          // el total del día es solo lo tuyo; lo que pagaste por otras personas ya se ve en violeta en su fila
          let own = 0
          for (const { kind, t } of g.items) if (kind === 'tx' && !t.who) own += t.type === 'income' ? t.amount : -t.amount
          const hasOwn = g.items.some(x => x.kind === 'tx' && !x.t.who)
          return (
            <section key={g.date || 'monto'} className="daygroup" aria-label={g.date ? dayLabel(g.date) : BY_AMOUNT[sort]}>
              <h2 className="rise" style={{ '--i': Math.min(gi, 6) * .4 }}><span>{g.date ? dayLabel(g.date) : BY_AMOUNT[sort]}</span><i aria-hidden="true" />
                {g.date && hasOwn && <em className={`num ${own >= 0 ? 'pos' : ''}`}>{own >= 0 ? '+' : '−'}{fmt(own)}</em>}</h2>
              <div className="txlist">
                {g.items.map(({ kind, t }, i) => kind === 'move'
                  ? <TransferRow key={'m' + t.id} i={gi + i} anim={row++ < ANIM} t={t} from={accOf(t.from)} to={accOf(t.to)} onEdit={onEditTransfer} />
                  : <TxRow key={t.id} i={gi + i} anim={row++ < ANIM} tx={t} cat={getCat(t.type, t.category)} account={hasAcc ? accOf(t.account) : null} onEdit={onEdit} onDelete={onDelete} onSettle={onSettle} />)}
              </div>
            </section>
          )
        })
      )}
      {left > 0 && <button ref={moreRef} className="btn btn-ghost list-more" onClick={more}>Ver más movimientos ({left})</button>}

      {pick?.wide && (
        <div ref={menuRef} popover="auto" className="fmenu">
          <Picker pick={pick.id} stats={stats} type={type} cat={cat} month={month} sort={sort} setSort={setSort} options={options} set={set} close={() => { pick.anchor.focus(); setPick(null) }} />
        </div>
      )}
      <Sheet open={!!pick && !pick.wide} onClose={() => setPick(null)} title={PICK_TITLE[pick?.id]}>
        <Picker pick={pick?.id} stats={stats} type={type} cat={cat} month={month} sort={sort} setSort={setSort} options={options} set={set} close={() => setPick(null)} />
      </Sheet>
      <ExportSheet open={exporting} onClose={() => setExporting(false)} tx={tx} transfers={transfers} cardTx={cardTx} accounts={accounts} getCat={getCat} />
    </>
  )
}

const PICK_TITLE = { period: 'Periodo', type: 'Tipo', cat: 'Categoría', sort: 'Ordenar por' }

const SORT_INFO = {
  fecha: [CalendarArrowDown, 'Lo último que anotaste, arriba'], antiguos: [CalendarArrowUp, 'Desde lo primero que anotaste'],
  monto: [ArrowDownWideNarrow, 'Los más grandes primero'], menor: [ArrowUpNarrowWide, 'Los más pequeños primero'],
}
const fold = w => (w || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const count = o => (o?.n ? `${o.n} movimiento${o.n !== 1 ? 's' : ''}` : 'Sin movimientos')

/** La lista de un filtro: cada opción dice qué hay detrás (movimientos y monto). Una sola elección con ✓; al elegir
 *  se aplica y se cierra (salvo «Elegir un mes»). Las categorías van de la que más pesa a la que menos, con buscador. */
function Picker({ pick, stats, type, cat, month, sort, setSort, options, set, close }) {
  const now = thisMonth(), prev = shiftMonth(now, -1)
  const [other, setOther] = useState(() => !!month && month !== now && month !== prev)
  const [qc, setQc] = useState('')
  if (!pick || !stats) return null
  const period = !month ? 'todo' : other ? 'otro' : month === now ? 'este' : month === prev ? 'pasado' : 'otro'
  const choose = (apply, keep) => { apply(); if (!keep) close() }
  const st = k => stats[k]
  let items, value, onPick
  if (pick === 'period') {
    value = period
    onPick = v => choose(() => { setOther(v === 'otro'); set({ month: v === 'todo' ? '' : v === 'este' ? now : v === 'pasado' ? prev : month || shiftMonth(now, -2) }) }, v === 'otro')
    items = [
      { v: 'todo', l: 'Todo el tiempo', sub: count(st('')), Icon: Layers },
      { v: 'este', l: 'Este mes', sub: `${monthTitle(now)} · ${count(st(now))}`, Icon: CalendarDays },
      { v: 'pasado', l: 'Mes pasado', sub: `${monthTitle(prev)} · ${count(st(prev))}`, Icon: CalendarDays },
      { v: 'otro', l: 'Elegir un mes', sub: period === 'otro' ? `${monthTitle(month)} · ${count(st(month))}` : 'Cualquier mes anterior', Icon: CalendarSearch },
    ]
  } else if (pick === 'type') {
    value = type
    onPick = v => choose(() => set({ type: v, cat: '' }))
    items = [
      { v: '', l: 'Todo', sub: count(st('')), Icon: Layers },
      { v: 'income', l: 'Ingresos', sub: count(st('income')), amt: st('income') && '+' + fmt(st('income').sum), Icon: ArrowUpRight, cls: 'is-in' },
      { v: 'expense', l: 'Gastos', sub: count(st('expense')), amt: st('expense') && '−' + fmt(st('expense').sum), Icon: ArrowDownRight, cls: 'is-out' },
    ]
  } else if (pick === 'cat') {
    value = cat
    onPick = v => choose(() => set({ cat: v }))
    const f = fold(qc)
    items = [
      ...(f ? [] : [{ v: '', l: 'Todas', sub: count(st('')), Icon: Layers }]),
      ...options.filter(c => !f || fold(c.name).includes(f))
        .map(c => ({ v: c.id, l: c.name, sub: count(st(c.id)), amt: st(c.id) && fmt(st(c.id).sum), color: c.color, n: st(c.id)?.sum || 0 }))
        .sort((a, b) => b.n - a.n || a.l.localeCompare(b.l)),
    ]
  } else {
    value = sort
    onPick = v => choose(() => setSort(v))
    items = SORTS.map(([v, l]) => ({ v, l, sub: SORT_INFO[v][1], Icon: SORT_INFO[v][0] }))
  }
  return (
    <div className={`filters picker is-${pick}`}>
      {pick === 'cat' && options.length > 8 && (
        <label className="search picker-search">
          <Search aria-hidden="true" />
          <input className="input" type="search" placeholder="Buscar categoría" value={qc} onChange={e => setQc(e.target.value)} autoFocus={hasMouse()} aria-label="Buscar categoría" />
        </label>
      )}
      <ul className="set-rows" role="radiogroup" aria-label={PICK_TITLE[pick]}>
        {items.map(({ v, l, sub, amt, Icon, color, cls }) => (
          <li key={v}><button type="button" className="set-row opt" role="radio" aria-checked={value === v} onClick={() => onPick(v)}>
            <span className={`opt-ico ${cls || ''}`} style={color ? { '--c': color } : undefined} aria-hidden="true">{Icon ? <Icon /> : <i />}</span>
            <span className="set-row-txt"><b>{l}</b>{sub && <small>{sub}</small>}</span>
            {amt && <span className="num opt-amt">{amt}</span>}
            <Check className={`set-check ${value === v ? '' : 'off'}`} aria-hidden="true" />
          </button></li>
        ))}
        {!items.length && <li className="opt-none">Ninguna categoría se llama así.</li>}
      </ul>
      {pick === 'period' && period === 'otro' && <>
        <MonthSwitch month={month} setMonth={m => set({ month: m })} />
        <div className="actions"><button type="button" className="btn btn-brass" onClick={close}>Listo</button></div>
      </>}
    </div>
  )
}
