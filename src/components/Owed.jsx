import { useDeferredValue, useMemo, useState } from 'react'
import { Archive, Check, ChevronDown, ChevronRight, HandCoins, Pencil, Sigma } from 'lucide-react'
import { Money, Seg } from './ui'
import { fmt, hexAlpha, dayShort, cycleOf, owedBy } from '../finance'

const VIEWS = [{ value: 'tx', label: 'Gastos' }, { value: 'card', label: 'Tarjeta' }, { value: 'all', label: 'Total' }]
const OTHER = { tx: 'card', card: 'tx' }
const IN = { tx: 'en gastos', card: 'en la tarjeta' }           // «+$X en la tarjeta»
const GROUP = { tx: 'De tus gastos', card: 'De la tarjeta' }

/** «Te deben», en Inicio y en Movimientos: una fila por persona. Los gastos que pagaste por otros y las compras
 *  de la tarjeta van aparte; «Total» los suma, y dentro de cada persona se puede ver solo su deuda total.
 *  Lo cobrado se archiva solo: quien está al día pasa a «Al día» y cada pago queda guardado en «Ya pagado». */
export default function OwedPanel({ people, view: wanted, onView, limit = 4, card, accounts, getCat, onToggle, onSettleAll, onEdit, style }) {
  const [open, setOpen] = useState(null)
  const shownOpen = useDeferredValue(open)            // la fila responde ya; su detalle se dibuja en pedacitos
  const [showDone, setShowDone] = useState(false)
  const [showPaid, setShowPaid] = useState(false)
  const [all, setAll] = useState(false)
  const [full, setFull] = useState(null)             // persona de la que se ve la deuda total, aunque la vista sea otra
  const by = useMemo(() => ({ tx: owedBy(people, 'tx'), card: owedBy(people, 'card'), all: people }), [people])
  if (!people.length) return null

  // Quien solo usa una de las dos formas no ve el selector.
  const both = by.tx.length > 0 && by.card.length > 0
  const view = both ? wanted : 'all'
  const other = both && OTHER[view]
  const otherOf = key => (other && by[other].find(p => p.key === key)?.pending) || 0
  const otherTotal = other ? by[other].reduce((a, p) => a + p.pending, 0) : 0

  // Ya vienen ordenadas por lo pendiente: con más de `limit`, se ven las que más deben y el resto detrás de «Ver todo».
  const SHOW = limit
  const owing = by[view].filter(p => p.pending > 0)
  const hidden = all ? 0 : Math.max(0, owing.length - SHOW)
  const done = by[view].filter(p => p.pending <= 0)
  const total = owing.reduce((a, p) => a + p.pending, 0)
  const where = t => t.src === 'card'
    ? [!both && 'Tarjeta', card && `Corte ${dayShort(cycleOf(t.date, card.cutDay))}`].filter(Boolean).join(' · ') || 'Tarjeta'
    : accounts.find(a => a.id === t.account)?.name || 'De tu saldo'

  const row = (t, i, name) => {
    const label = t.note || getCat('expense', t.category).name
    return (
      <div key={t.src + t.id} className="pitem" style={{ '--i': Math.min(i, 8) }}>
        <button className={`check ${t.settled ? 'on' : ''}`} onClick={() => onToggle(t)} aria-pressed={!!t.settled} aria-label={`${name} pagó ${label}`}><Check /></button>
        <span className="pitem-info"><b>{label}</b><small className="muted">{where(t)} · {t.settled && t.settledOn ? `pagó el ${dayShort(t.settledOn)}` : dayShort(t.date)}</small></span>
        <span className={`num ${t.settled ? 'muted done' : ''}`}>{fmt(t.amount)}</span>
        <button className="icon-btn" onClick={() => onEdit(t)} aria-label={`Editar ${label}`} title="Editar"><Pencil /></button>
      </div>
    )
  }

  return (
    <section className="panel rise" style={style} aria-labelledby="owed-h">
      <div className="panel-h">
        <h3 id="owed-h">Te deben</h3><span className="spacer" />
        {total > 0 && <b style={{ color: 'var(--ext)' }}><Money value={total} /></b>}
        <p>{otherTotal > 0 ? `Y ${fmt(otherTotal)} más ${IN[other]}.` : owing.length ? 'Toca a alguien para marcar lo que ya te pagó.' : 'Lo que pagas por otras personas aparece aquí.'}</p>
      </div>
      {both && <div className="owed-views"><Seg full label="Qué deudas ver" value={view} onChange={v => { setFull(null); onView(v) }} options={VIEWS} /></div>}
      {owing.length === 0 && <p className="owed-clear"><Check aria-hidden="true" />{other ? `Nadie te debe nada ${IN[view]}.` : 'Nadie te debe nada. Todo cobrado.'}</p>}
      <div className="people">
        {[...owing.slice(0, owing.length - hidden), ...(showDone && !hidden ? done : [])].map((part, i) => {
          const isOpen = open === part.key
          const also = otherOf(part.key)
          const whole = other && full === part.key
          const p = whole ? people.find(x => x.key === part.key) : part
          const pend = p.items.filter(t => !t.settled).sort((a, b) => b.date.localeCompare(a.date))
          const paid = p.items.filter(t => t.settled).sort((a, b) => (b.settledOn || b.date).localeCompare(a.settledOn || a.date))
          const seePaid = showPaid || !pend.length
          const rows = seePaid ? [...pend, ...paid] : pend
          const groups = view === 'all' || whole ? ['tx', 'card'].filter(s => rows.some(t => t.src === s)) : []   // en el total, cada deuda sigue bajo su título
          return (
            <div key={p.key} className={`person ${isOpen ? 'open' : ''} ${i >= SHOW ? 'person-more' : ''}`} style={i >= SHOW ? { '--i': i - SHOW } : undefined}>
              <button className={`person-top ${also > 0 ? 'has-also' : ''}`} onClick={() => { setOpen(isOpen ? null : p.key); setShowPaid(false); setFull(null) }} aria-expanded={isOpen}>
                <span className="avatar" aria-hidden="true" style={{ background: hexAlpha(p.color, .22), color: 'var(--text)', boxShadow: `inset 0 0 0 1.5px ${hexAlpha(p.color, .7)}` }}>{p.name.slice(0, 1).toUpperCase()}</span>
                <span className="person-info">
                  <b>{p.name}</b>
                  <span className="muted">{pend.length ? `${pend.length} pendiente${pend.length !== 1 ? 's' : ''}` : 'Al día'}{p.settled > 0 && !also ? ` · pagó ${fmt(p.settled)}` : ''}</span>
                </span>
                <span className={`person-amt ${p.pending > 0 ? 'num' : 'muted'}`}>{p.pending > 0 ? fmt(p.pending) : 'Al día'}</span>
                {also > 0 && <span className="person-also">{whole ? 'Deuda total, gastos y tarjeta' : `+${fmt(also)} ${IN[other]}`}</span>}
                <ChevronRight className="chev" aria-hidden="true" />
              </button>
              {isOpen && shownOpen === part.key && (
                <div className="person-body">
                  {groups.length > 1 ? groups.map(s => {
                    const mine = rows.filter(t => t.src === s)
                    return (
                      <div key={s} role="group" aria-label={GROUP[s]}>
                        <div className="owed-src"><span>{GROUP[s]}</span><span className="num">{fmt(mine.reduce((a, t) => a + (t.settled ? 0 : t.amount), 0))}</span></div>
                        {mine.map((t, i) => row(t, i, p.name))}
                      </div>
                    )
                  }) : rows.map((t, i) => row(t, i, p.name))}
                  <div className="person-actions">
                    {p.pending > 0 && <button className="btn btn-brass btn-sm" onClick={() => onSettleAll(p.key, view === 'all' || whole ? undefined : view)}><HandCoins aria-hidden="true" />{p.name} me pagó {also > 0 && !whole ? 'esto' : 'todo'} ({fmt(p.pending)})</button>}
                    {also > 0 && (
                      <button className="btn btn-ghost btn-sm" onClick={() => setFull(whole ? null : p.key)}>
                        <Sigma aria-hidden="true" />{whole ? `Ver solo ${view === 'tx' ? 'tus gastos' : 'la tarjeta'}` : `Ver su deuda total (${fmt(p.pending + also)})`}
                      </button>
                    )}
                    {paid.length > 0 && pend.length > 0 && (
                      <button className="btn btn-ghost btn-sm" aria-expanded={showPaid} onClick={() => setShowPaid(v => !v)}>
                        <Archive aria-hidden="true" />{showPaid ? 'Ocultar lo ya pagado' : `Ya pagado (${paid.length})`}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {owing.length > SHOW && (
        <button className="btn btn-ghost more-btn owed-all" aria-expanded={all} onClick={() => { setAll(v => !v); if (all && owing.findIndex(p => p.key === open) >= SHOW) setOpen(null) }}>
          {all ? 'Ver menos' : `Ver todo · ${owing.length - SHOW} persona${owing.length - SHOW !== 1 ? 's' : ''} más`}
          <ChevronDown aria-hidden="true" style={{ transform: all ? 'rotate(180deg)' : 'none' }} />
        </button>
      )}
      {done.length > 0 && !hidden && (
        <button className="btn btn-ghost btn-sm owed-archive" aria-expanded={showDone} onClick={() => setShowDone(v => !v)}>
          <Archive aria-hidden="true" />{showDone ? 'Ocultar a quienes están al día' : `Al día (${done.length})`}
        </button>
      )}
    </section>
  )
}
