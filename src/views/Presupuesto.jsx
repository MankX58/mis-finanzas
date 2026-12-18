import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, List, GlassWater, Plus, Target, TriangleAlert } from 'lucide-react'
import MonthHead from '../components/MonthHead'
import { Empty, Money, Tabs } from '../components/ui'
import { ChartPanel } from '../components/charts/kit'
import Vasos from '../components/charts/Vasos'
import { fmt, monthTotals, monthTitle, daysInMonth, thisMonth, today, ld, sv } from '../finance'

export default function Presupuesto({ tx, budgets, getCat, month, setMonth, onNew, onEdit, goTo }) {
  const [view, setViewState] = useState(() => ld('mf_presupuesto_view', 'vasos'))
  const setView = v => { setViewState(v); sv('mf_presupuesto_view', v) }
  const T = useMemo(() => monthTotals(tx, month), [tx, month])
  const now = thisMonth()
  const [y, m] = month.split('-').map(Number)
  const dim = daysInMonth(y, m)
  const dayNow = month === now ? Number(today().slice(8)) : month < now ? dim : 0
  const daysLeft = month === now ? dim - dayNow + 1 : 0

  const totalLimit = budgets.reduce((a, b) => a + b.amount, 0)
  const totalSpent = budgets.reduce((a, b) => a + (T.byCat[b.category] || 0), 0)
  const left = totalLimit - totalSpent
  const sorted = useMemo(() => [...budgets].sort((a, b) => (T.byCat[b.category] || 0) / b.amount - (T.byCat[a.category] || 0) / a.amount), [budgets, T])
  const overs = budgets.filter(b => (T.byCat[b.category] || 0) > b.amount).length
  const usedPct = totalLimit > 0 ? Math.min(totalSpent / totalLimit, 1) : 0

  return (
    <div className="view">
      {/* En el celular es una pantalla dentro de Movimientos: «Atrás» vuelve allá (y el botón Atrás de Android también) */}
      <button type="button" className="set-back narrow-only" onClick={() => (history.state?.from === 'movimientos' ? history.back() : goTo('movimientos'))}>
        <ChevronLeft aria-hidden="true" />Movimientos
      </button>
      <MonthHead title="Presupuesto" sub="Un límite al mes por categoría, para no pasarte." month={month} setMonth={setMonth}>
        <button className="btn btn-brass" onClick={onNew}><Plus aria-hidden="true" />Nuevo presupuesto</button>
      </MonthHead>

      {budgets.length === 0 ? (
        <div className="panel rise" style={{ '--i': 1 }}>
          <Empty Icon={Target} title="Ponle un límite a lo que más gastas" action={<button className="btn btn-brass" onClick={onNew}>Crear mi primer presupuesto</button>}>
            Por ejemplo: «Comida, máximo $450.000 al mes». Te avisaremos cuando vayas cerca del límite.
          </Empty>
        </div>
      ) : (
        <>
          <section className="panel hero rise" style={{ '--i': 1 }} aria-labelledby="budget-h">
            <span className="hero-lbl" id="budget-h">{left >= 0 ? `Te quedan para gastar en ${monthTitle(month)}` : `Te pasaste en ${monthTitle(month)} por`}</span>
            <b className={`display hero-num ${left >= 0 ? '' : 'neg'}`}><Money value={Math.abs(left)} /></b>
            {daysLeft > 0 && left > 0 && <p className="hero-sub"><b className="num">{fmt(Math.floor(left / daysLeft))}</b> por día durante los {daysLeft} días que faltan.</p>}
            <div className="bar hero-bar" role="progressbar" aria-label="Presupuesto usado" aria-valuenow={Math.round(usedPct * 100)} aria-valuemin="0" aria-valuemax="100">
              <b style={{ width: `${usedPct * 100}%`, background: left < 0 ? 'var(--alert)' : usedPct >= .8 ? 'var(--warn)' : 'var(--brass)' }} />
            </div>
            <small className="muted num">Gastaste {fmt(totalSpent)} de {fmt(totalLimit)} presupuestados</small>
            {overs > 0 && <small className="neg with-ico"><TriangleAlert aria-hidden="true" />{overs} categoría{overs > 1 ? 's' : ''} ya {overs > 1 ? 'pasaron' : 'pasó'} su límite</small>}
          </section>

          <Tabs label="Cómo ver los presupuestos" value={view} onChange={setView}
            options={[{ value: 'lista', label: 'Lista', Icon: List }, { value: 'vasos', label: 'Vasos', Icon: GlassWater }]} />

          {view === 'vasos' ? (
            <ChartPanel title={`Vasos de ${monthTitle(month)}`} sub="La línea punteada es el límite. Toca un vaso para editarlo"
              table={{ head: ['Categoría', 'Gastado', 'Límite', 'Uso'], rows: sorted.map(b => [getCat('expense', b.category).name, fmt(T.byCat[b.category] || 0), fmt(b.amount), Math.round(((T.byCat[b.category] || 0) / b.amount) * 100) + '%']) }}>
              <div role="tabpanel"><Vasos budgets={sorted} expByCat={T.byCat} getCat={getCat} onPick={b => onEdit(b)} /></div>
            </ChartPanel>
          ) : (
            <section className="panel" role="tabpanel" aria-label="Presupuestos por categoría">
              <ul className="blist">
                {sorted.map(b => {
                  const cat = getCat('expense', b.category)
                  const spent = T.byCat[b.category] || 0
                  const ratio = spent / b.amount
                  const over = ratio > 1
                  const proj = dayNow > 2 && month === now ? (spent / dayNow) * dim : null
                  const willOver = proj != null && !over && proj > b.amount
                  const state = over ? `Te pasaste por ${fmt(spent - b.amount)}` : `Quedan ${fmt(b.amount - spent)}`
                  return (
                    <li key={b.id}>
                      <button className="brow" onClick={() => onEdit(b)}
                        aria-label={`${cat.name}: gastado ${fmt(spent)} de ${fmt(b.amount)}, ${Math.round(ratio * 100)}%. ${state}.${willOver ? ' A este ritmo lo superarás.' : ''} Editar`}>
                        <span className="brow-top">
                          <span className="brow-name"><i style={{ background: cat.color }} />{cat.name}</span>
                          <span className="num brow-amt">{fmt(spent)} <small>/ {fmt(b.amount)}</small></span>
                          <ChevronRight className="chev" aria-hidden="true" />
                        </span>
                        <span className="bar" aria-hidden="true">
                          <b style={{ width: `${Math.min(ratio, 1) * 100}%`, background: over ? 'var(--alert)' : ratio >= .8 ? 'var(--warn)' : 'var(--brass)' }} />
                          {proj != null && !over && <i className="bar-proj" style={{ left: `${Math.min(proj / b.amount, 1) * 100}%` }} />}
                        </span>
                        <span className="brow-foot" aria-hidden="true">
                          <span className={`with-ico ${over ? 'neg' : ratio >= .8 ? 'warn' : 'muted'}`}>{over && <TriangleAlert aria-hidden="true" />}{state}</span>
                          {willOver && <span className="warn">A este ritmo llegarás a unos {fmt(Math.round(proj / 1000) * 1000)}</span>}
                          <span className="muted"><span className="num">{Math.round(ratio * 100)}%</span> usado</span>

                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
