import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Search, ReceiptText, Target, X, Wallet, SlidersHorizontal, ArrowDownRight, ArrowUpRight, Download } from 'lucide-react'
import MonthHead, { MonthSwitch } from '../components/MonthHead'
import TxRow, { TransferRow } from '../components/TxRow'
import OwedPanel from '../components/Owed'
import { Empty, Seg, Sheet, Tabs } from '../components/ui'
import { ExportSheet } from '../components/Sheets'
import { CARD_CAT, fmt, fmtSigned, dayLabel, monthTitle, thisMonth, shiftMonth, owedBy, ld, sv, totalOf } from '../finance'

const PAGE = 40, ANIM = 12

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
  const [sheet, setSheet] = useState(false)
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
    return [...base, ...moves].sort(sort === 'monto'
      ? (a, b) => b.t.amount - a.t.amount || b.t.date.localeCompare(a.t.date)
      : (a, b) => b.t.date.localeCompare(a.t.date) || Number(b.t.id) - Number(a.t.id))
  }, [tx, transfers, q, type, cat, month, acc, getCat, sort]) // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    if (sort === 'monto') return list.length ? [{ date: '', items: list }] : []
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

  // filtros activos como etiquetas que se quitan con un toque
  const active = [
    type && { label: type === 'income' ? 'Ingresos' : 'Gastos', clear: { type: '', cat: '' } },
    month && { label: monthTitle(month), clear: { month: '' } },
    cat && { label: catName || 'Categoría', clear: { cat: '' } },
  ].filter(Boolean)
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
        <button className="btn btn-ghost" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <SlidersHorizontal aria-hidden="true" />Filtros{active.length > 0 && <><span className="badge" aria-hidden="true">{active.length}</span><span className="sr">, {active.length} activos</span></>}
        </button>
        <button className="btn btn-ghost wide-only" onClick={() => setExporting(true)} aria-haspopup="dialog" aria-label="Exportar a Excel" title="Exportar a Excel">
          <Download aria-hidden="true" /><span className="hide-m">Exportar</span>
        </button>
      </div>

      {active.length > 0 && (
        <div className="chips rise" style={{ '--i': 2 }} role="group" aria-label="Filtros activos">
          {active.map(f => (
            <button key={f.label} className="chip chip-x" aria-pressed="true" onClick={() => set(f.clear)} aria-label={`Quitar filtro: ${f.label}`}>
              <span className="cap">{f.label}</span><X aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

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
            <section key={g.date || 'monto'} className="daygroup" aria-label={g.date ? dayLabel(g.date) : 'Del monto mayor al menor'}>
              <h2 className="rise" style={{ '--i': Math.min(gi, 6) * .4 }}><span>{g.date ? dayLabel(g.date) : 'Del monto mayor al menor'}</span><i aria-hidden="true" />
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

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Filtros">
        <FilterBody type={type} cat={cat} month={month} sort={sort} setSort={setSort} options={options} set={set} />
        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={() => set({ type: '', cat: '', month: '' })} disabled={!type && !cat && !month}>Limpiar</button>
          <button type="button" className="btn btn-brass" onClick={() => setSheet(false)}>Ver {list.length} movimiento{list.length !== 1 ? 's' : ''}</button>
        </div>
      </Sheet>
      <ExportSheet open={exporting} onClose={() => setExporting(false)} tx={tx} transfers={transfers} cardTx={cardTx} accounts={accounts} getCat={getCat} />
    </>
  )
}

/** Cuerpo de «Filtros»: secciones con título, de lo más usado (tipo, periodo) a lo menos usado (orden). */
function FilterBody({ type, cat, month, sort, setSort, options, set }) {
  const now = thisMonth(), prev = shiftMonth(now, -1)
  const [other, setOther] = useState(() => !!month && month !== now && month !== prev)
  const period = !month ? 'todo' : other ? 'otro' : month === now ? 'este' : month === prev ? 'pasado' : 'otro'
  const pickPeriod = v => {
    setOther(v === 'otro')
    set({ month: v === 'todo' ? '' : v === 'este' ? now : v === 'pasado' ? prev : month || shiftMonth(now, -2) })
  }
  const PERIODS = [['todo', 'Todo'], ['este', 'Este mes'], ['pasado', 'Mes pasado'], ['otro', 'Otro mes']]
  return (
    <div className="filters">
      <section className="fsec" aria-labelledby="f-type"><h3 id="f-type">Tipo</h3>
        <Seg full label="Tipo" value={type} onChange={v => set({ type: v, cat: '' })}
          options={[{ value: '', label: 'Todo' }, { value: 'income', label: 'Ingresos', cls: 'inc', Icon: ArrowUpRight }, { value: 'expense', label: 'Gastos', cls: 'exp', Icon: ArrowDownRight }]} />
      </section>
      <section className="fsec" aria-labelledby="f-when"><h3 id="f-when">Periodo</h3>
        <div className="catpick periods" role="group" aria-labelledby="f-when">
          {PERIODS.map(([v, l]) => <button key={v} type="button" className="chip" aria-pressed={period === v} onClick={() => pickPeriod(v)}>{l}</button>)}
        </div>
        {period === 'otro' && <MonthSwitch month={month} setMonth={m => set({ month: m })} />}
      </section>
      <section className="fsec" aria-labelledby="f-cat"><h3 id="f-cat">Categoría</h3>
        <div className="catpick" role="group" aria-labelledby="f-cat">
          <button type="button" className="chip" aria-pressed={!cat} onClick={() => set({ cat: '' })}>Todas</button>
          {options.map(c => (
            <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => set({ cat: cat === c.id ? '' : c.id })}>
              <i className="dot" style={{ background: c.color }} aria-hidden="true" />{c.name}
            </button>
          ))}
        </div>
      </section>
      <section className="fsec" aria-labelledby="f-sort"><h3 id="f-sort">Ordenar por</h3>
        <Seg full label="Ordenar por" value={sort} onChange={setSort} options={[{ value: 'fecha', label: 'Más recientes' }, { value: 'monto', label: 'Monto mayor' }]} />
      </section>
    </div>
  )
}
