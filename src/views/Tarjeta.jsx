import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Archive, ArchiveRestore, ArrowDownWideNarrow, ArrowUpDown, ArrowUpNarrowWide, CalendarArrowDown, CalendarArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CreditCard, Download, HandCoins, Pencil, Plus, SlidersHorizontal, Trash2, User, Users, RotateCcw, ShoppingBag, X, Layers, Search } from 'lucide-react'
import CreditCardFace from '../components/CreditCardFace'
import { Empty, Money, Seg, Sheet, Tabs } from '../components/ui'
import { ExportSheet } from '../components/Sheets'
import { FilterChips, OptionList, fold } from '../components/FilterMenu'
// Las gráficas pesan: se cargan solo al abrir su pestaña.
const CardCharts = lazy(() => import('../components/CardCharts'))
import {
  fmt, hexAlpha, cardOverview, cycleStart, payDateOf, shiftCycle, cycleStatus, peopleByCycle, peopleSummary, personKey, owedState,
  dayShort, relDays, diffDays, today, dayLabel, ld, sv,
} from '../finance'

const STATUS = {
  open: { cls: '',     text: (cut) => `En curso · cierra ${relDays(diffDays(today(), cut))}` },
  due:  { cls: 'warn', text: (cut, pay) => `Cerrado · pagas el ${dayShort(pay)} (${relDays(diffDays(today(), pay))})` },
  late: { cls: 'bad',  text: (cut, pay) => `Vencido · debías pagar el ${dayShort(pay)}` },
  paid: { cls: 'good', text: () => 'Pagado' },
}

// Encabezado de cada corte en «Te deben»
const OWED = {
  open: c => `En curso · cierra ${relDays(diffDays(today(), c.cut))}`,
  due:  c => `Cerró · cóbrales antes del ${dayShort(c.pay)}`,
  late: c => `Venció el ${dayShort(c.pay)} · aún te deben`,
  done: () => 'Todo cobrado',
}
const CARD_SORTS = [
  ['fecha', 'Más recientes', 'La última compra, arriba', CalendarArrowDown], ['antiguos', 'Más antiguas', 'Desde la primera del ciclo', CalendarArrowUp],
  ['monto', 'Monto mayor', 'Las más grandes primero', ArrowDownWideNarrow], ['menor', 'Monto menor', 'Las más pequeñas primero', ArrowUpNarrowWide],
]
const names = list => list.length <= 2 ? list.join(' y ') : `${list.slice(0, 2).join(', ')} y ${list.length - 2} más`

export default function Tarjeta({ tx = [], onEditPayment, card, cardTx, cardPaid, owedArchived = {}, onArchiveCut, onAutoArchived, getCat, onSetup, onAdd, onEdit, onDelete, onToggleSettled, onSettlePerson, onTogglePaid }) {
  const [sel, setSel] = useState(null)
  const [view, setView] = useState('compras')      // compras | deben | graficas
  const shownView = useDeferredValue(view)           // la píldora se mueve ya; la pestaña se dibuja en pedacitos
  const [filter, setFilter] = useState('all')       // all | own | ext | <personKey>
  const [catF, setCatF] = useState('')              // '' = todas las categorías
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('fecha')
  const [openP, setOpenP] = useState(null)
  // «Te deben»: qué cortes se ven desplegados y si se archivan solos los ya cobrados (se guarda en este dispositivo)
  const [prefs, setPrefsState] = useState(() => ({ open: 'last', archive: true, ...ld('mf_deben_prefs', {}) }))
  const setPrefs = p => { setPrefsState(prev => { const n = { ...prev, ...p }; sv('mf_deben_prefs', n); return n }); setToggled({}); prevAuto.current = null }
  const [toggled, setToggled] = useState({})        // cortes abiertos o cerrados a mano: { [cut]: bool }
  const [showArchived, setShowArchived] = useState(false)
  const [optsOpen, setOptsOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const tabsRef = useRef(null)

  const co = useMemo(() => card && cardOverview(card, cardTx, cardPaid), [card, cardTx, cardPaid])
  const owedCycles = useMemo(() => card ? peopleByCycle(cardTx, card.cutDay) : [], [card, cardTx])
  // Solo cortes activos: al marcar un corte como pagado, lo que te pagaron de él sale del total
  const received = owedCycles.reduce((a, c) => a + (cardPaid[c.cut] ? 0 : c.settled), 0)
  const owedTotal = owedCycles.reduce((a, c) => a + c.pending, 0)

  // Del más reciente al más viejo. Un corte cerrado se archiva solo cuando ya te pagaron todo,
  // o a mano (owedArchived[cut]: true archiva, false lo deja a la vista). El corte en curso nunca se archiva.
  const owed = card ? owedCycles.map(c => { const p = payDateOf(c.cut, card.payDay); return { ...c, pay: p, state: owedState(c.cut, p, c.pending) } }) : []
  const isArchived = c => c.state !== 'open' && (owedArchived[c.cut] ?? (prefs.archive && c.state === 'done'))
  const archived = owed.filter(isArchived)
  const shown = owed.filter(c => !isArchived(c))
  // Aviso con «Deshacer» cuando un corte se archiva solo (p. ej. al marcar el último pago)
  const autoKey = owed.filter(c => isArchived(c) && owedArchived[c.cut] === undefined).map(c => c.cut).join()
  const prevAuto = useRef(null)
  useEffect(() => {
    const now = autoKey ? autoKey.split(',') : []
    if (prevAuto.current) now.filter(k => !prevAuto.current.includes(k)).forEach(k => onAutoArchived?.(k))
    prevAuto.current = now
  }, [autoKey]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!card) {
    return (
      <div className="view tarjeta-view">
        <header className="pagehead rise"><div><h1>Tarjeta</h1><p>Cuánto pagas tú, cuánto es de otros y cuándo vence.</p></div></header>
        <div className="panel rise" style={{ '--i': 1 }}>
          <Empty Icon={CreditCard} title="Configura tu tarjeta de crédito" action={<button className="btn btn-brass" onClick={onSetup}>Configurar mi tarjeta</button>}>
            Solo necesito tu día de corte y tu día de pago. Cada compra caerá en su ciclo y sabrás cuánto pagas tú y cuánto es de otras personas.
          </Empty>
        </div>
      </div>
    )
  }

  const cut = sel || co.curCut
  const cyc = co.cycles[cut] || { cut, own: 0, ext: 0, items: [] }
  const start = cycleStart(cut, card.cutDay)
  const pay = payDateOf(cut, card.payDay)
  const paid = !!cardPaid[cut]
  const payment = paid && tx.find(t => t.cut === cut)   // el gasto que se anotó al pagar este corte
  const status = cycleStatus(cut, pay, paid)
  const earliest = Object.keys(co.cycles).sort()[0] || co.curCut
  const latest = Object.keys(co.cycles).sort().pop() || co.curCut
  const lastCut = latest > co.curCut ? latest : co.curCut

  const isWho = (t, w) => w === 'all' || (w === 'own' ? !t.who : w === 'ext' ? !!t.who : personKey(t.who) === w)
  const s0 = fold(q.trim())
  const inQ = t => !s0 || fold(t.note).includes(s0) || fold(t.who).includes(s0) || fold(getCat('expense', t.category).name).includes(s0)
  const dir = sort === 'antiguos' || sort === 'menor' ? -1 : 1
  const list = cyc.items
    .filter(t => isWho(t, filter) && (!catF || t.category === catF) && inQ(t))
    .sort(sort === 'monto' || sort === 'menor'
      ? (a, b) => dir * (b.amount - a.amount) || b.date.localeCompare(a.date)
      : (a, b) => dir * (b.date.localeCompare(a.date) || Number(b.id) - Number(a.id)))
  const cyclePeople = peopleSummary(cyc.items)
  const cycleCats = [...new Set(cyc.items.map(t => t.category))].map(id => getCat('expense', id))
  const listTotal = list.reduce((a, t) => a + t.amount, 0)
  // Por día, como en Movimientos; ordenadas por monto van en una sola lista
  const byAmount = sort === 'monto' || sort === 'menor'
  const groups = []
  for (const t of list) {
    const g = groups[groups.length - 1]
    if (!byAmount && g?.date === t.date) g.items.push(t)
    else if (!byAmount || !g) groups.push({ date: byAmount ? '' : t.date, items: [t] })
    else g.items.push(t)
  }
  const filtered = filter !== 'all' || !!catF || !!q
  const clearFilters = () => { setFilter('all'); setCatF(''); setQ('') }
  // Filtros a la vista, igual que en Movimientos: el ciclo ya es el periodo, así que aquí van «De quién» y «Categoría».
  const whoP = cyclePeople.find(p => p.key === filter), catO = catF && getCat('expense', catF)
  const FILTERS = [
    { id: 'sort', on: sort !== 'fecha', label: sort !== 'fecha' ? CARD_SORTS.find(x => x[0] === sort)[1] : '', Icon: ArrowUpDown, aria: 'Ordenar' },
    { id: 'who', on: filter !== 'all', label: filter === 'all' ? 'De quién' : filter === 'own' ? 'Mías' : filter === 'ext' ? 'De otros' : whoP?.name || 'De quién', dot: filter === 'own' ? 'var(--own)' : filter !== 'all' ? 'var(--ext)' : undefined },
    { id: 'cat', on: !!catF, label: catO ? catO.name : 'Categoría', dot: catO?.color },
  ]
  // Cuántas compras y cuánto suman detrás de cada opción, con el otro filtro y la búsqueda puestos.
  const statsFor = k => {
    const out = {}, add = (key, t) => { const o = (out[key] ||= { n: 0, sum: 0 }); o.n++; o.sum += t.amount }
    for (const t of cyc.items) {
      if ((k !== 'who' && !isWho(t, filter)) || (k !== 'cat' && catF && t.category !== catF) || !inQ(t)) continue
      add('', t)
      if (k === 'cat') add(t.category, t)
      if (k === 'who') { add(t.who ? 'ext' : 'own', t); if (t.who) add(personKey(t.who), t) }
    }
    return out
  }
  const pickList = (id, close) => {
    const st = statsFor(id), n = o => (o?.n ? `${o.n} compra${o.n !== 1 ? 's' : ''}` : 'Sin compras'), amt = o => o && fmt(o.sum)
    const choose = f => v => { f(v); close() }
    if (id === 'sort') return <OptionList label="Ordenar por" value={sort} onPick={choose(setSort)}
      items={CARD_SORTS.map(([v, l, sub, Icon]) => ({ v, l, sub, Icon }))} />
    if (id === 'who') return <OptionList label="De quién" value={filter} onPick={choose(setFilter)} search="Buscar persona" empty="sin compras" items={[
      { v: 'all', l: 'Todas', sub: n(st['']), Icon: Layers },
      { v: 'own', l: 'Mías', sub: n(st.own), amt: amt(st.own), color: 'var(--own)' },
      ...(cyclePeople.length ? [{ v: 'ext', l: 'De otras personas', sub: n(st.ext), amt: amt(st.ext), color: 'var(--ext)' }] : []),
      ...cyclePeople.map(p => ({ v: p.key, l: p.name, sub: n(st[p.key]), amt: amt(st[p.key]), Icon: User, cls: 'is-ext', s: st[p.key]?.sum || 0, empty: !st[p.key] })).sort((a, b) => b.s - a.s),
    ]} />
    return <OptionList label="Categoría" value={catF} onPick={choose(setCatF)} search="Buscar categoría" empty="sin compras" items={[
      { v: '', l: 'Todas', sub: n(st['']), Icon: Layers },
      ...cycleCats.map(c => ({ v: c.id, l: c.name, sub: n(st[c.id]), amt: amt(st[c.id]), color: c.color, s: st[c.id]?.sum || 0, empty: !st[c.id] })).sort((a, b) => b.s - a.s || a.l.localeCompare(b.l)),
    ]} />
  }
  const usedPct = card.limit > 0 ? Math.min(co.usedTotal / card.limit, 1) : 0
  const lastOwed = shown.find(c => c.state !== 'late') || shown[0]
  const isOpen = c => toggled[c.cut] ?? (prefs.open === 'all' || (prefs.open === 'last' && c === lastOwed))

  const viewCyclePurchases = (key, who = 'all', cat = '') => {
    setSel(key)
    setFilter(who)
    setCatF(cat)
    setQ('')
    setView('compras')
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    tabsRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <div className="view tarjeta-view">
      {/* Sin botón propio de «Registrar compra»: el «Registrar» del menú, estando aquí, ya abre una compra con tarjeta */}
      <header className="pagehead rise">
        <div><h1>Tarjeta</h1><p>Cuánto pagas tú, cuánto es de otros y cuándo vence.</p></div>
      </header>

      <div className="card-top">
        {/* Lo principal: cuánto pagas tú en este ciclo */}
        <section className="panel rise cyclepanel" style={{ '--i': 1 }} aria-label="Ciclo de la tarjeta">
          <div className="cyclehead">
            <button className="icon-btn" disabled={cut <= earliest} onClick={() => setSel(shiftCycle(cut, -1, card.cutDay))} aria-label="Ciclo anterior"><ChevronLeft /></button>
            <div>
              <b>{dayShort(start)} – {dayShort(cut)}</b>
              <small className="muted">Ciclo que cierra el {dayShort(cut)}</small>
            </div>
            <button className="icon-btn" disabled={cut >= lastCut} onClick={() => setSel(shiftCycle(cut, 1, card.cutDay))} aria-label="Ciclo siguiente"><ChevronRight /></button>
            <span className={`status ${STATUS[status].cls}`}>{STATUS[status].text(cut, pay)}</span>
          </div>

          <div className="paynow">
            <span>Pagas tú este ciclo</span>
            <b className="display num" key={cut}><Money value={cyc.own} /></b>
            {cyc.ext > 0 && <small className="muted">El banco te {status === 'open' ? 'cobrará' : 'cobra'} {fmt(cyc.own + cyc.ext)}: {fmt(cyc.ext)} son de otras personas.</small>}
          </div>

          {/* Con el ciclo abierto el pago es la excepción (pagar antes del corte): va discreto y lo dice */}
          {paid ? (
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => onTogglePaid(cut)}><RotateCcw aria-hidden="true" />Reabrir ciclo</button>
          ) : status !== 'open' ? (
            <button className="btn btn-brass" style={{ width: '100%' }} onClick={() => onTogglePaid(cut)}><Check aria-hidden="true" />Ya pagué este ciclo</button>
          ) : cyc.own > 0 ? (
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => onTogglePaid(cut)}><Check aria-hidden="true" />Pagué por adelantado</button>
          ) : null}
          {payment && (
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => onEditPayment(payment.id)}>
              <Pencil aria-hidden="true" />Anoté que pagaste {fmt(payment.amount)} · Cambiar
            </button>
          )}

          <details className="disclose">
            <summary>Ver detalle del ciclo<ChevronDown aria-hidden="true" /></summary>
            <div className="disclose-body">
              <div className="ledger">
                <div className="lrow"><span className="lbl"><i className="sw" style={{ background: 'var(--own)' }} />Tuyo</span><i className="leader" /><span className="val num">{fmt(cyc.own)}</span></div>
                <div className="lrow"><span className="lbl"><i className="sw" style={{ background: 'var(--ext)' }} />De otras personas</span><i className="leader" /><span className="val num" style={{ color: 'var(--ext)' }}>{fmt(cyc.ext)}</span></div>
                <div className="lrow total"><span className="lbl">El banco te {status === 'open' ? 'cobrará' : 'cobra'}</span><i className="leader" /><span className="val num">{fmt(cyc.own + cyc.ext)}</span></div>
              </div>
            </div>
          </details>
        </section>

        <div className="card-aside rise" style={{ '--i': 2 }}>
          <CreditCardFace card={card} onEdit={onSetup} />
          <div className="panel debt">
            <span className="muted">Deuda tuya en total</span>
            <b className="display num"><Money value={co.debt} /></b>
            <small className="muted">Todos los ciclos sin pagar, sin contar lo de otras personas.</small>
            {card.limit > 0 && (
              <div className="limit">
                {/* cupo en dos tonos: lo tuyo y lo de otras personas, que también lo ocupa */}
                <div className="bar bar-2" role="progressbar" aria-label="Cupo usado" aria-valuenow={Math.round(usedPct * 100)} aria-valuemin="0" aria-valuemax="100"
                  aria-valuetext={`${Math.round(usedPct * 100)}% usado: ${fmt(co.debt)} tuyo y ${fmt(co.usedTotal - co.debt)} de otras personas`}>
                  <b style={{ width: `${Math.min(co.debt / card.limit, 1) * 100}%`, background: usedPct > .85 ? 'var(--warn)' : 'var(--own)' }} />
                  <b style={{ width: `${Math.min((co.usedTotal - co.debt) / card.limit, 1 - Math.min(co.debt / card.limit, 1)) * 100}%`, background: 'var(--ext)' }} />
                </div>
                <small className="muted">Disponible <span className="num">{fmt(Math.max(card.limit - co.usedTotal, 0))}</span> de <span className="num">{fmt(card.limit)}</span>{co.usedTotal > co.debt ? <>, <span className="num ext">{fmt(co.usedTotal - co.debt)}</span> ocupado por otras personas</> : null}</small>
              </div>
            )}
          </div>
        </div>
      </div>

      <div ref={tabsRef} className="tabs-anchor">
        <Tabs label="Secciones de la tarjeta" value={view} onChange={setView} options={[
          { value: 'compras', label: 'Compras' },
          { value: 'deben', label: 'Te deben', badge: owedTotal > 0 ? <span className="badge ext-badge" aria-hidden="true">{owedCycles.reduce((n, c) => n + c.people.filter(p => p.pending > 0).length, 0)}</span> : null },
          { value: 'graficas', label: 'Gráficas' },
        ]} />
      </div>

      {shownView === 'compras' && (
        <section className="panel" role="tabpanel" aria-label="Compras del ciclo">
          <div className="panel-h buys-h">
            <h3>Compras del {dayShort(start)} al {dayShort(cut)}</h3>
            <span className="spacer" />
            {filtered && list.length > 0 && <b className="num">{fmt(listTotal)}</b>}
            {filtered && <button className="btn btn-ghost btn-sm" onClick={clearFilters}><X aria-hidden="true" />Quitar filtros</button>}
            {/* En PC, al lado de la lista: la compra se agrega donde se va a ver. Secundaria: la principal es «Registrar» del menú,
                que en esta pestaña ya abre una compra con tarjeta. En el celular basta el «+» de la barra. */}
            {cyc.items.length > 0 && <button className="btn btn-ghost btn-sm wide-only" onClick={() => onAdd()}><Plus aria-hidden="true" />Compra</button>}
            {cardTx.length > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={() => setExporting(true)} aria-haspopup="dialog" aria-label="Exportar a Excel" title="Exportar a Excel">
                <Download aria-hidden="true" /><span className="wide-only">Exportar</span>
              </button>
            )}
            <p>{filtered ? `${list.length} de ${cyc.items.length}` : cyc.items.length} compra{cyc.items.length !== 1 ? 's' : ''}</p>
          </div>
          {cyc.items.length > 1 && (
            <div className="toolbar buys-tools">
              <label className="search">
                <Search aria-hidden="true" />
                <input className="input" type="search" placeholder="Buscar" title="Busca por nota, categoría o persona" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar compras" />
              </label>
              <FilterChips filters={FILTERS} title={{ sort: 'Ordenar por', who: 'De quién', cat: 'Categoría' }}>{pickList}</FilterChips>
            </div>
          )}
          {list.length === 0 ? (
            <Empty Icon={ShoppingBag} title={cyc.items.length ? 'Nada con ese filtro' : 'Sin compras en este ciclo'}
              action={cyc.items.length ? <button className="btn btn-ghost" onClick={clearFilters}>Quitar filtros</button> : <button className="btn btn-brass" onClick={() => onAdd()}>Registrar una compra</button>}>
              {cyc.items.length ? 'Prueba con otra palabra o quita los filtros.' : `Las compras entre el ${dayShort(start)} y el ${dayShort(cut)} aparecen aquí.`}
            </Empty>
          ) : (
            groups.map((g, gi) => {
              // el total del día es lo tuyo; lo de otras personas se ve en violeta en su fila
              const own = g.items.reduce((a, t) => a + (t.who ? 0 : t.amount), 0)
              const title = g.date ? dayLabel(g.date) : sort === 'monto' ? 'De la compra mayor a la menor' : 'De la compra menor a la mayor'
              return (
            <section key={g.date || 'monto'} className="daygroup" aria-label={title}>
              <h3><span>{title}</span><i aria-hidden="true" />{g.date && own > 0 && <em className="num">{fmt(own)}</em>}</h3>
            <div className="txlist">
              {g.items.map((t, i) => {
                const cat = getCat('expense', t.category)
                const whose = t.who ? `${t.who} ${t.settled ? 'ya pagó' : 'te debe'}` : 'Mía'
                return (
                  <div key={t.id} className="txrow rise" style={{ '--i': Math.min(gi + i, 8) * .5 }}>
                    <button className="txrow-main" onClick={() => onEdit(t.id)} aria-label={`${t.note || cat.name}, ${fmt(t.amount)}, ${cat.name}, ${whose}, ${dayLabel(t.date)}. Editar`}>
                      <span className={`txrow-ico ${t.who ? 'is-ext' : 'is-out'}`} aria-hidden="true">{t.who ? <User /> : <CreditCard />}</span>
                      <span className="txrow-info">
                        <span className="txrow-name">{t.note || cat.name}</span>
                        <span className="txrow-meta"><i className="dot" style={{ background: t.who ? 'var(--ext)' : 'var(--own)' }} aria-hidden="true" /><span>{whose} · {cat.name}{g.date ? '' : ` · ${dayLabel(t.date)}`}</span></span>
                      </span>
                      <span className={`txrow-amt num ${t.who && t.settled ? 'muted done' : ''}`}>{fmt(t.amount)}</span>
                    </button>
                    <span className="txrow-act">
                      {t.who && <button className={`icon-btn ${t.settled ? 'on' : ''}`} onClick={() => onToggleSettled(t.id)} aria-pressed={!!t.settled} title={t.settled ? 'Marcar como pendiente' : 'Marcar como pagado'} aria-label={`${t.who} pagó ${t.note || 'esta compra'}`}><Check /></button>}
                      <button className="icon-btn hov" onClick={() => onEdit(t.id)} title="Editar" aria-label={`Editar ${t.note || cat.name}`}><Pencil /></button>
                      <button className="icon-btn danger hov" onClick={() => onDelete(t.id)} title="Eliminar" aria-label={`Eliminar ${t.note || cat.name}`}><Trash2 /></button>
                    </span>
                  </div>
                )
              })}
            </div>
            </section>
              )
            })
          )}
        </section>
      )}

      {shownView === 'deben' && (
        <section className="panel" role="tabpanel" aria-label="Lo que te deben">
          <div className="panel-h">
            <h3>Lo que te deben</h3><span className="spacer" />{owedTotal > 0 && <b style={{ color: 'var(--ext)' }}><Money value={owedTotal} /></b>}
            <button className="icon-btn panel-opts" onClick={() => setOptsOpen(true)} aria-label="Opciones de «Te deben»" title="Opciones"><SlidersHorizontal aria-hidden="true" /></button>
            <p>Compras que hiciste para otras personas, por corte y por persona.</p>
          </div>
          {owedCycles.length === 0 ? (
            <Empty Icon={Users} title="Nadie te debe nada">Cuando anotes una compra que es de otra persona, activa «Es de otra persona» y aquí verás cuánto debe cada quien.</Empty>
          ) : (
            <div className="owed-cycles">
              {shown.length === 0 && <p className="owed-clear"><Check aria-hidden="true" />Todo cobrado. Los cortes anteriores están archivados.</p>}
              {[...shown, ...(showArchived ? archived : [])].map(c => {
                const open = isOpen(c)
                const debtors = c.people.filter(p => p.pending > 0).map(p => p.name)
                return (
                  <div key={c.cut} className={`owed-cycle is-${c.state} ${open ? 'open' : ''}`}>
                    <h4 className="owed-cycle-h">
                      <button className="owed-cycle-head" aria-expanded={open} aria-controls={`oc-${c.cut}`} onClick={() => setToggled(t => ({ ...t, [c.cut]: !open }))}>
                        <span className="owed-cycle-title">
                          <small>{c.state === 'late' && <CircleAlert aria-hidden="true" />}{OWED[c.state](c)}</small>
                          <b>{dayShort(c.start)} al {dayShort(c.cut)}</b>
                          <span className="muted">{debtors.length ? `${names(debtors)} te ${debtors.length > 1 ? 'deben' : 'debe'}` : `${c.people.length} persona${c.people.length !== 1 ? 's' : ''} · todo pagado`}</span>
                        </span>
                        <span className="owed-cycle-total">
                          <strong className="num">{c.pending > 0 ? fmt(c.pending) : 'Al día'}</strong>
                          {c.settled > 0 && <small>Te pagaron {fmt(c.settled)}</small>}
                        </span>
                        <ChevronDown className="chev" aria-hidden="true" />
                      </button>
                    </h4>
                    {open && (
                      <div className="owed-cycle-body" id={`oc-${c.cut}`}>
                      <div className="people">
                        {c.people.map(p => {
                          const personId = `${c.cut}:${p.key}`
                          const total = p.pending + p.settled
                          const open = openP === personId
                          return (
                            <div key={p.key} className={`person ${open ? 'open' : ''}`}>
                              <button className="person-top" onClick={() => setOpenP(open ? null : personId)} aria-expanded={open}>
                                <span className="avatar" aria-hidden="true" style={{ background: hexAlpha(p.color, .22), color: 'var(--text)', boxShadow: `inset 0 0 0 1.5px ${hexAlpha(p.color, .7)}` }}>{p.name.slice(0, 1).toUpperCase()}</span>
                                <span className="person-info">
                                  <b>{p.name}</b>
                                  <span className="muted">{p.count} compra{p.count !== 1 ? 's' : ''}{p.settled > 0 ? ` · pagó ${fmt(p.settled)}` : ''}</span>
                                  <span className="bar"><b style={{ width: `${total ? (p.settled / total) * 100 : 0}%`, background: p.color }} /></span>
                                </span>
                                <span className={`person-amt ${p.pending > 0 ? 'num' : 'muted'}`}>{p.pending > 0 ? fmt(p.pending) : 'Al día'}</span>
                                <ChevronRight className="chev" aria-hidden="true" />
                              </button>
                              {open && (
                                <div className="person-body">
                                  {p.items.slice().sort((a, b) => b.date.localeCompare(a.date)).map((t, i) => (
                                    <div key={t.id} className="pitem" style={{ '--i': Math.min(i, 8) }}>
                                      <button className={`check ${t.settled ? 'on' : ''}`} onClick={() => onToggleSettled(t.id)} aria-pressed={!!t.settled} aria-label={`${p.name} pagó ${t.note || getCat('expense', t.category).name}`}><Check /></button>
                                      <span className="pitem-info"><b>{t.note || getCat('expense', t.category).name}</b><small className="muted">{dayShort(t.date)}</small></span>
                                      <span className={`num ${t.settled ? 'muted done' : ''}`}>{fmt(t.amount)}</span>
                                      <button className="icon-btn" onClick={() => onEdit(t.id)} aria-label={`Editar ${t.note || 'la compra'}`} title="Editar"><Pencil /></button>
                                    </div>
                                  ))}
                                  <div className="person-actions">
                                    {p.pending > 0
                                      ? <button className="btn btn-ghost btn-sm" onClick={() => onSettlePerson(p.key, true, c.cut)}><HandCoins aria-hidden="true" />{p.name} me pagó todo ({fmt(p.pending)})</button>
                                      : <button className="btn btn-ghost btn-sm" onClick={() => onSettlePerson(p.key, false, c.cut)}>Reabrir pagos de este ciclo</button>}
                                    <button className="btn btn-ghost btn-sm" onClick={() => viewCyclePurchases(c.cut)}>Ver compras del ciclo</button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                      {c.state !== 'open' && (
                        <div className="owed-cycle-foot">
                          {isArchived(c)
                            ? <button className="btn btn-ghost btn-sm" onClick={() => onArchiveCut(c.cut, false)}><ArchiveRestore aria-hidden="true" />Sacar del archivo</button>
                            : <button className="btn btn-ghost btn-sm" onClick={() => onArchiveCut(c.cut, true)}><Archive aria-hidden="true" />Archivar este corte</button>}
                        </div>
                      )}
                      </div>
                    )}
                  </div>
                )
              })}
              {archived.length > 0 && (
                <button className="btn btn-ghost owed-archive" aria-expanded={showArchived} onClick={() => setShowArchived(v => !v)}>
                  <Archive aria-hidden="true" />{showArchived ? 'Ocultar cortes archivados' : `Ver cortes archivados (${archived.length})`}
                </button>
              )}
            </div>
          )}
          <Sheet open={optsOpen} onClose={() => setOptsOpen(false)} title="Opciones">
            <div className="field">
              <span className="lbl">Cortes desplegados al entrar</span>
              <Seg full label="Cortes desplegados al entrar" value={prefs.open} onChange={v => setPrefs({ open: v })}
                options={[{ value: 'last', label: 'El último' }, { value: 'all', label: 'Todos' }, { value: 'none', label: 'Ninguno' }]} />
            </div>
            <div className="field">
              <span className="lbl">Cortes cerrados en los que ya te pagaron todo</span>
              <Seg full label="Cortes ya cobrados" value={prefs.archive} onChange={v => setPrefs({ archive: v })}
                options={[{ value: true, label: 'Archivar' }, { value: false, label: 'Dejar a la vista' }]} />
              <small className="muted">Un corte en el que aún te deben no se archiva solo. Si ya cerró, puedes archivarlo tú con «Archivar este corte», aunque no haya llegado la fecha de pago.</small>
            </div>
            <div className="actions"><button className="btn btn-brass" onClick={() => setOptsOpen(false)}>Listo</button></div>
          </Sheet>
          {received > 0 && (
            <div className="received-summary">
              <HandCoins aria-hidden="true" />
              <div><b>Total que te han pagado</b><small className="muted">Lo que ya te pagaron de los cortes que aún no marcas como pagados. No cambia tus cuentas.</small></div>
              <strong className="num"><Money value={received} /></strong>
            </div>
          )}
        </section>
      )}

      <ExportSheet open={exporting} onClose={() => setExporting(false)} card={card} cycle={[start, cut]} cardTx={cardTx} getCat={getCat} />

      {shownView === 'graficas' && (
        <Suspense fallback={<div className="panel skeleton" aria-hidden="true"><i /><i /><i className="sk-chart" /></div>}>
          <CardCharts card={card} cardTx={cardTx} co={co} cut={cut} onPickCut={setSel} getCat={getCat}
            onFilter={(who, cat) => viewCyclePurchases(cut, who, cat)} />
        </Suspense>
      )}
    </div>
  )
}
