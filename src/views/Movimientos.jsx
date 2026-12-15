import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Search, ReceiptText, X, Wallet, SlidersHorizontal, ArrowDownRight, ArrowUpRight, Download } from 'lucide-react'
import MonthHead, { MonthSwitch } from '../components/MonthHead'
import TxRow, { TransferRow } from '../components/TxRow'
import OwedPanel from '../components/Owed'
import { Empty, Seg, Sheet, Tabs } from '../components/ui'
import { ExportSheet } from '../components/Sheets'
import { CARD_CAT, fmt, fmtSigned, dayLabel, monthTitle, thisMonth, owedBy } from '../finance'

const PAGE = 40, ANIM = 12

/** Dos pestañas: la lista de siempre y quién te debe por gastos que pagaste tú. Sin gastos por otros, solo la lista. */
export default function Movimientos({ people = [], card, onSettleAllOwed, onEditOwed, ...props }) {
  const [tab, setTab] = useState('lista')
  const shown = useDeferredValue(tab)                  // la píldora se mueve ya; la vista nueva se dibuja en pedacitos
  const [owedView, setOwedView] = useState('tx')       // aquí siempre se entra por los gastos normales
  const loans = useMemo(() => owedBy(people, 'tx'), [people])
  const owing = loans.filter(p => p.pending > 0).length
  return (
    <div className="view">
      <MonthHead title="Movimientos" sub="Todo lo que entra y sale, día por día." />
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
    return [...base, ...moves].sort((a, b) => b.t.date.localeCompare(a.t.date) || Number(b.t.id) - Number(a.t.id))
  }, [tx, transfers, q, type, cat, month, acc, getCat]) // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const g = []
    for (const t of list) {
      const last = g[g.length - 1]
      if (last && last.date === t.t.date) last.items.push(t)
      else g.push({ date: t.t.date, items: [t] })
    }
    return g
  }, [list])

  // Se dibuja por partes: con miles de movimientos, pintar todo de una vez tardaba 20 s en un celular lento.
  // Llegan más filas al acercarse al final (o con el botón); los filtros vuelven a empezar arriba.
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => setLimit(PAGE), [q, type, cat, month, acc])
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
  const exp = txs.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0)
  const filtered = q || type || cat || month || acc
  const total = Object.values(balances).reduce((a, v) => a + v, 0)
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
          <input className="input" type="search" placeholder="Buscar: mercado, arriendo…" value={q} onChange={e => set({ q: e.target.value })} aria-label="Buscar movimientos" />
        </label>
        <button className="btn btn-ghost" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <SlidersHorizontal aria-hidden="true" />Filtros{active.length > 0 && <><span className="badge" aria-hidden="true">{active.length}</span><span className="sr">, {active.length} activos</span></>}
        </button>
        <button className="btn btn-ghost" onClick={() => setExporting(true)} aria-haspopup="dialog" aria-label="Exportar a Excel" title="Exportar a Excel">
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

      <div className="resultbar rise" style={{ '--i': 3 }}>
        <span>{list.length} movimiento{list.length !== 1 ? 's' : ''}{acc && hasAcc ? ` · ${acc === 'none' ? 'sin cuenta' : accOf(acc)?.name}` : ''}</span>
        <span className="spacer" />
        {inc > 0 && <span className="num pos">+{fmt(inc)}</span>}
        {exp > 0 && <span className="num neg">−{fmt(exp)}</span>}
        {filtered && <button className="btn btn-ghost btn-sm" onClick={clearAll}><X aria-hidden="true" />Quitar filtros</button>}
      </div>

      {groups.length === 0 ? (
        <div className="panel"><Empty Icon={ReceiptText} title={filtered ? 'Nada coincide con esa búsqueda' : 'Aquí verás todo lo que entra y sale'}
          action={filtered ? <button className="btn btn-ghost" onClick={clearAll}>Quitar filtros</button> : <button className="btn btn-brass" onClick={onAdd}>Registrar gasto o ingreso</button>}>
          {filtered ? 'Prueba con otra palabra o quita los filtros.' : 'Cada gasto o ingreso que anotes aparece aquí, agrupado por día.'}
        </Empty></div>
      ) : (
        shown.map((g, gi) => {
          const dayTotal = g.items.reduce((a, { kind, t }) => a + (kind === 'move' ? 0 : t.type === 'income' ? t.amount : -t.amount), 0)
          return (
            <section key={g.date} className="daygroup" aria-label={dayLabel(g.date)}>
              <h3 className="rise" style={{ '--i': Math.min(gi, 6) * .4 }}><span>{dayLabel(g.date)}</span><i aria-hidden="true" />{g.items.some(x => x.kind === 'tx') && <em className={`num ${dayTotal >= 0 ? 'pos' : ''}`}>{dayTotal >= 0 ? '+' : '−'}{fmt(dayTotal)}</em>}</h3>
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

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Filtrar movimientos">
        <div className="field"><span className="lbl">¿Qué quieres ver?</span>
          <Seg full label="Tipo" value={type} onChange={v => set({ type: v, cat: '' })}
            options={[{ value: '', label: 'Todo' }, { value: 'income', label: 'Ingresos', cls: 'inc', Icon: ArrowUpRight }, { value: 'expense', label: 'Gastos', cls: 'exp', Icon: ArrowDownRight }]} />
        </div>
        <div className="field"><span className="lbl">¿De cuándo?</span>
          <Seg full label="Periodo" value={month ? 'mes' : 'todo'} onChange={v => set({ month: v === 'mes' ? (month || thisMonth()) : '' })}
            options={[{ value: 'todo', label: 'Todo el tiempo' }, { value: 'mes', label: 'Un mes' }]} />
          {month && <MonthSwitch month={month} setMonth={m => set({ month: m })} />}
        </div>
        <div className="field"><span className="lbl">Categoría</span>
          <div className="catpick" role="group" aria-label="Categoría">
            <button type="button" className="chip" aria-pressed={!cat} onClick={() => set({ cat: '' })}>Todas</button>
            {options.map(c => (
              <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => set({ cat: cat === c.id ? '' : c.id })}>
                <i className="dot" style={{ background: c.color }} aria-hidden="true" />{c.name}
              </button>
            ))}
          </div>
        </div>
        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={() => set({ type: '', cat: '', month: '' })} disabled={!type && !cat && !month}>Limpiar</button>
          <button type="button" className="btn btn-brass" onClick={() => setSheet(false)}>Ver {list.length} movimiento{list.length !== 1 ? 's' : ''}</button>
        </div>
      </Sheet>
      <ExportSheet open={exporting} onClose={() => setExporting(false)} tx={tx} transfers={transfers} cardTx={cardTx} accounts={accounts} getCat={getCat} />
    </>
  )
}
