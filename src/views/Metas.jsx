import { Check, ChevronDown, ChevronRight, HandCoins, PiggyBank, Plus } from 'lucide-react'
import MonthHead from '../components/MonthHead'
import { Empty, Money, Tabs } from '../components/ui'
import { fmt, debtStatus, goalPlan, dayShort, monthTitle, relDays, diffDays, today } from '../finance'

const ratio = (a, b) => (b > 0 ? Math.min(a / b, 1) : 0)
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** Sello de terminado. Se estampa con animación solo la vez que se completa (`now`). */
const Seal = ({ children, now }) => <span className={`seal ${now ? 'now' : ''}`}><Check aria-hidden="true" />{children}</span>

/** Lo terminado se guarda plegado al final de la lista. */
function Finished({ label, children }) {
  return (
    <details className="donebox">
      <summary>{label}<ChevronDown aria-hidden="true" /></summary>
      <ul className="blist">{children}</ul>
    </details>
  )
}

/** Planes: lo que estás juntando (la plata sigue en tus cuentas) y lo que te falta por pagar. */
export default function Metas({ tx, debts, goals, balance, view, setView, fresh, onNewGoal, onGoal, onNewDebt, onDebt }) {
  const isDebts = view === 'deudas'
  return (
    <div className="view">
      <MonthHead title="Planes" sub="Lo que estás juntando y lo que te falta por pagar.">
        <button className="btn btn-brass hide-m" onClick={isDebts ? onNewDebt : onNewGoal}><Plus aria-hidden="true" />{isDebts ? 'Nueva deuda' : 'Nueva meta'}</button>
      </MonthHead>
      <div className="rise" style={{ '--i': 1 }}>
        <Tabs label="Qué ver" value={view} onChange={setView}
          options={[{ value: 'ahorros', label: 'Ahorros', Icon: PiggyBank }, { value: 'deudas', label: 'Deudas', Icon: HandCoins }]} />
      </div>
      <div role="tabpanel" key={view} aria-label={isDebts ? 'Deudas' : 'Ahorros'}>
        {isDebts
          ? <Debts tx={tx} debts={debts} fresh={fresh} onNew={onNewDebt} onPick={onDebt} />
          : <Savings goals={goals} balance={balance} fresh={fresh} onNew={onNewGoal} onPick={onGoal} />}
      </div>
    </div>
  )
}

// ─── AHORROS ──────────────────────────────────────────────────────────────────
function Savings({ goals, balance, fresh, onNew, onPick }) {
  if (!goals.length) return (
    <div className="panel">
      <Empty Icon={PiggyBank} title="Junta para algo concreto" action={<button className="btn btn-brass" onClick={onNew}>Crear mi primera meta</button>}>
        El SOAT, un viaje o un colchón para emergencias. La plata se queda en tus cuentas: solo la apartas, y la app te dice cuánto te queda libre.
      </Empty>
    </div>
  )
  const t = today()
  const saved = goals.reduce((a, g) => a + g.saved, 0)
  const free = balance - saved
  const aimed = goals.filter(g => g.target)
  const aimedSaved = aimed.reduce((a, g) => a + Math.min(g.saved, g.target), 0)
  const aimedTotal = aimed.reduce((a, g) => a + g.target, 0)
  const rows = goals.map(g => ({ g, p: goalPlan(g, t) }))
  const open = rows.filter(r => !r.p.done || r.g.id === fresh)
  const done = rows.filter(r => r.p.done && r.g.id !== fresh)
  return (
    <div className="metas-grid">
      <section className="panel hero" aria-labelledby="sav-h">
        <span className="hero-lbl" id="sav-h">Apartado en tus metas</span>
        <b className="display hero-num"><Money value={saved} /></b>
        <p className="hero-sub">
          {free >= 0
            ? <>De los <b className="num">{fmt(balance)}</b> que tienes, te quedan libres <b className="num">{fmt(free)}</b>.</>
            : <>Apartaste <b className="num neg">{fmt(-free)}</b> más de lo que tienes. Saca de alguna meta o revisa tus saldos.</>}
        </p>
        {aimedTotal > 0 && (
          <>
            <div className="bar hero-bar" role="progressbar" aria-label="Avance de tus metas" aria-valuenow={Math.round(ratio(aimedSaved, aimedTotal) * 100)} aria-valuemin="0" aria-valuemax="100">
              <b style={{ width: `${ratio(aimedSaved, aimedTotal) * 100}%`, background: 'var(--brass)' }} />
            </div>
            <small className="muted">Llevas <span className="num">{fmt(aimedSaved)}</span> de los <span className="num">{fmt(aimedTotal)}</span> que te propusiste</small>
          </>
        )}
      </section>

      <section className="panel" aria-label="Tus metas">
        {open.length > 0
          ? <ul className="blist">{open.map(r => <GoalRow key={r.g.id} {...r} now={r.g.id === fresh} onPick={onPick} />)}</ul>
          : <p className="muted alldone">Todas tus metas están listas.</p>}
        {done.length > 0 && <Finished label={`Listas (${done.length})`}>{done.map(r => <GoalRow key={r.g.id} {...r} onPick={onPick} />)}</Finished>}
      </section>
    </div>
  )
}

function GoalRow({ g, p, now, onPick }) {
  const r = g.target ? ratio(g.saved, g.target) : null
  const behind = p.expected != null && !p.late && r < p.expected - 0.05
  const state = !g.target ? 'Sin tope: apartas lo que puedas' : `Te faltan ${fmt(p.left)} de ${fmt(g.target)}`
  const plan = p.late ? 'Ya pasó la fecha que te pusiste' : p.perMonth ? `Unos ${fmt(p.perMonth)} al mes hasta ${monthTitle(g.by.slice(0, 7))}` : ''
  return (
    <li>
      <button className="brow" onClick={() => onPick(g)}
        aria-label={`${g.name}: llevas ${fmt(g.saved)}${g.target ? ` de ${fmt(g.target)}` : ''}. ${p.done ? 'Lista' : [state, plan].filter(Boolean).join('. ')}. Apartar o sacar`}>
        <span className="brow-top">
          <span className="brow-name">{g.name}</span>
          <span className="num brow-amt">{fmt(g.saved)}</span>
          <ChevronRight className="chev" aria-hidden="true" />
        </span>
        {g.target ? (
          <span className="bar" aria-hidden="true">
            <b style={{ width: `${r * 100}%`, background: 'var(--brass)' }} />
            {p.expected != null && <i className="bar-proj" style={{ left: `${p.expected * 100}%` }} />}
          </span>
        ) : null}
        <span className="brow-foot" aria-hidden="true">
          <span className="foot-main">
            {p.done ? <Seal now={now}>Lista</Seal> : <span className="muted">{state}</span>}
            {plan && !p.done && <span className={p.late ? 'warn' : 'muted'}>{plan}</span>}
            {behind && <span className="warn">Deberías llevar unos {fmt(Math.round(p.expected * g.target / 1000) * 1000)}</span>}
          </span>
          {g.target ? <span className="num muted">{Math.round(r * 100)}%</span> : null}
        </span>
      </button>
    </li>
  )
}

// ─── DEUDAS ───────────────────────────────────────────────────────────────────
function Debts({ tx, debts, fresh, onNew, onPick }) {
  if (!debts.length) return (
    <div className="panel">
      <Empty Icon={HandCoins} title="Anota lo que debes" action={<button className="btn btn-brass" onClick={onNew}>Anotar una deuda</button>}>
        Un préstamo del banco, el ICETEX o lo que te prestó alguien. Cada abono baja lo que debes y sale de tu saldo, sin contar como gasto.
      </Empty>
    </div>
  )
  const t = today()
  const rows = debts.map(d => ({ d, s: debtStatus(d, tx, t) }))
  const open = rows.filter(r => r.s.left > 0 || r.d.id === fresh)
  const done = rows.filter(r => r.s.left <= 0 && r.d.id !== fresh)
  const left = open.reduce((a, r) => a + r.s.left, 0)
  const paid = open.reduce((a, r) => a + r.s.paid, 0)
  const next = open.filter(r => r.s.due).sort((a, b) => a.s.due.localeCompare(b.s.due))[0]
  return (
    <div className="metas-grid">
      <section className="panel hero" aria-labelledby="debt-h">
        <span className="hero-lbl" id="debt-h">{left > 0 ? 'Debes en total' : 'Ya no debes nada'}</span>
        <b className="display hero-num"><Money value={left} /></b>
        <p className="hero-sub">
          {next
            ? <>Próxima cuota: <b>{next.d.name}</b>, el {dayShort(next.s.due)} <span className={next.s.state === 'late' ? 'neg' : next.s.state === 'soon' ? 'warn' : ''}>({next.s.state === 'late' ? 'atrasada' : relDays(diffDays(t, next.s.due))})</span>.</>
            : left > 0 ? 'Toca una deuda para anotar un abono.' : 'Todo lo que anotaste quedó pagado.'}
        </p>
        {paid > 0 && left > 0 && (
          <>
            <div className="bar hero-bar" role="progressbar" aria-label="Lo que ya pagaste" aria-valuenow={Math.round(ratio(paid, paid + left) * 100)} aria-valuemin="0" aria-valuemax="100">
              <b style={{ width: `${ratio(paid, paid + left) * 100}%`, background: 'var(--brass)' }} />
            </div>
            <small className="muted">Ya abonaste <span className="num">{fmt(paid)}</span>, el {Math.round(ratio(paid, paid + left) * 100)}% de lo que debías</small>
          </>
        )}
      </section>

      <section className="panel" aria-label="Tus deudas">
        {open.length > 0
          ? <ul className="blist">{open.map(r => <DebtRow key={r.d.id} {...r} t={t} now={r.d.id === fresh} onPick={onPick} />)}</ul>
          : <p className="muted alldone">No te queda nada por pagar.</p>}
        {done.length > 0 && <Finished label={`Pagadas (${done.length})`}>{done.map(r => <DebtRow key={r.d.id} {...r} t={t} onPick={onPick} />)}</Finished>}
      </section>
    </div>
  )
}

function DebtRow({ d, s, t, now, onPick }) {
  const r = ratio(s.paid, s.paid + s.left)
  const finished = s.left <= 0
  const quota = d.quota ? Math.min(d.quota, s.left) : 0
  const state = s.state === 'late' ? `Cuota atrasada desde el ${dayShort(s.due)}`
    : s.state === 'soon' ? `${quota ? `Cuota de ${fmt(quota)}` : 'Pago'} ${diffDays(t, s.due) === 0 ? 'vence hoy' : `vence ${relDays(diffDays(t, s.due))}`}`
    : s.due ? `Próxima cuota el ${dayShort(s.due)}`
    : s.paid > 0 ? `Llevas ${fmt(s.paid)} abonados` : 'Toca para anotar un abono'
  const end = s.quotas ? `${plural(s.quotas, 'cuota', 'cuotas')} más · terminas en ${monthTitle(s.end)}` : ''
  return (
    <li>
      <button className="brow" onClick={() => onPick(d)}
        aria-label={`${d.name}: ${finished ? `pagada, ${fmt(s.paid)}` : `te faltan ${fmt(s.left)}. ${state}`}${end ? `. ${end}` : ''}. ${finished ? 'Editar' : 'Anotar un abono'}`}>
        <span className="brow-top">
          <span className="brow-name">{d.name}</span>
          <span className="num brow-amt">{fmt(finished ? s.paid : s.left)}</span>
          <ChevronRight className="chev" aria-hidden="true" />
        </span>
        <span className="bar" aria-hidden="true"><b style={{ width: `${r * 100}%`, background: 'var(--brass)' }} /></span>
        <span className="brow-foot" aria-hidden="true">
          <span className="foot-main">
            {finished ? <Seal now={now}>Pagada</Seal> : <span className={s.state === 'late' ? 'neg' : s.state === 'soon' ? 'warn' : 'muted'}>{state}</span>}
            {end && <span className="muted">{end}</span>}
          </span>
          <span className="muted"><span className="num">{Math.round(r * 100)}%</span> pagado</span>
        </span>
      </button>
    </li>
  )
}
