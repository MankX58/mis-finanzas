import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Seg } from './ui'
import { monthTitle, shiftMonth, thisMonth } from '../finance'

/** Solo en el celular: Presupuesto vive junto a Movimientos (la barra de abajo tiene 4 destinos y «Registrar»). */
export function MoneySwitch({ current, goTo }) {
  return (
    <div className="narrow-only money-switch">
      <Seg full label="Ver" value={current} onChange={v => v !== current && goTo(v)}
        options={[{ value: 'movimientos', label: 'Movimientos' }, { value: 'presupuesto', label: 'Presupuesto' }]} />
    </div>
  )
}


/** Selector de mes (con salto rápido a "hoy"). */
export function MonthSwitch({ month, setMonth }) {
  const now = thisMonth()
  return (
    <div className="monthsw" role="group" aria-label="Mes">
      <button type="button" className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mes anterior"><ChevronLeft /></button>
      <b aria-live="polite">{monthTitle(month)}</b>
      <button type="button" className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Mes siguiente"><ChevronRight /></button>
      {month !== now && <button type="button" className="btn btn-ghost btn-sm monthsw-now" onClick={() => setMonth(now)}>Hoy</button>}
    </div>
  )
}

/** Cabecera de vista: título grande + acciones + selector de mes opcional. */
export default function MonthHead({ title, sub, month, setMonth, children }) {
  return (
    <header className="pagehead rise">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <span className="spacer" />
      {children}
      {month && <MonthSwitch month={month} setMonth={setMonth} />}
    </header>
  )
}
