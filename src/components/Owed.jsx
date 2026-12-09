import { useState } from 'react'
import { Archive, Check, ChevronDown, ChevronRight, HandCoins, Pencil } from 'lucide-react'
import { Money } from './ui'
import { fmt, hexAlpha, dayShort, cycleOf } from '../finance'

/** «Te deben» en Inicio: una fila por persona con lo pendiente (compras de la tarjeta + gastos que pagaste por otros).
 *  Lo cobrado se archiva solo: quien está al día pasa a «Al día» y cada pago queda guardado en «Ya pagado». */
export default function OwedPanel({ people, card, accounts, getCat, onToggle, onSettleAll, onEdit, style }) {
  const [open, setOpen] = useState(null)
  const [showDone, setShowDone] = useState(false)
  const [showPaid, setShowPaid] = useState(false)
  const [all, setAll] = useState(false)
  if (!people.length) return null

  // Ya vienen ordenadas por lo pendiente: con más de 4, se ven las 4 que más deben y el resto detrás de «Ver todo».
  const SHOW = 4
  const owing = people.filter(p => p.pending > 0)
  const hidden = all ? 0 : Math.max(0, owing.length - SHOW)
  const done = people.filter(p => p.pending <= 0)
  const total = owing.reduce((a, p) => a + p.pending, 0)
  const where = t => t.src === 'card'
    ? (card ? `Tarjeta · corte ${dayShort(cycleOf(t.date, card.cutDay))}` : 'Tarjeta')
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
        <p>{owing.length ? 'Toca a alguien para marcar lo que ya te pagó.' : 'Lo que pagas por otras personas aparece aquí.'}</p>
      </div>
      {owing.length === 0 && <p className="owed-clear"><Check aria-hidden="true" />Nadie te debe nada. Todo cobrado.</p>}
      <div className="people">
        {[...owing.slice(0, owing.length - hidden), ...(showDone && !hidden ? done : [])].map((p, i) => {
          const isOpen = open === p.key
          const pend = p.items.filter(t => !t.settled).sort((a, b) => b.date.localeCompare(a.date))
          const paid = p.items.filter(t => t.settled).sort((a, b) => (b.settledOn || b.date).localeCompare(a.settledOn || a.date))
          const seePaid = showPaid || !pend.length
          return (
            <div key={p.key} className={`person ${isOpen ? 'open' : ''} ${i >= SHOW ? 'person-more' : ''}`} style={i >= SHOW ? { '--i': i - SHOW } : undefined}>
              <button className="person-top" onClick={() => { setOpen(isOpen ? null : p.key); setShowPaid(false) }} aria-expanded={isOpen}>
                <span className="avatar" aria-hidden="true" style={{ background: hexAlpha(p.color, .2), color: p.color, boxShadow: `inset 0 0 0 1.5px ${hexAlpha(p.color, .55)}` }}>{p.name.slice(0, 1).toUpperCase()}</span>
                <span className="person-info">
                  <b>{p.name}</b>
                  <span className="muted">{pend.length ? `${pend.length} pendiente${pend.length !== 1 ? 's' : ''}` : 'Al día'}{p.settled > 0 ? ` · pagó ${fmt(p.settled)}` : ''}</span>
                </span>
                <span className={`person-amt ${p.pending > 0 ? 'num' : 'muted'}`}>{p.pending > 0 ? fmt(p.pending) : 'Al día'}</span>
                <ChevronRight className="chev" aria-hidden="true" />
              </button>
              {isOpen && (
                <div className="person-body">
                  {pend.map((t, i) => row(t, i, p.name))}
                  {seePaid && paid.map((t, i) => row(t, pend.length + i, p.name))}
                  <div className="person-actions">
                    {p.pending > 0 && <button className="btn btn-brass btn-sm" onClick={() => onSettleAll(p.key)}><HandCoins aria-hidden="true" />{p.name} me pagó todo ({fmt(p.pending)})</button>}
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
