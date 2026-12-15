import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ChevronDown, ChevronRight, CreditCard, HandCoins, PiggyBank, TrendingDown, TrendingUp, ReceiptText, Wallet } from 'lucide-react'
import { MonthSwitch } from '../components/MonthHead'
import TxRow from '../components/TxRow'
import OwedPanel from '../components/Owed'
import { Empty, Money, Seg, Tabs } from '../components/ui'
import { ChartPanel, Legend } from '../components/charts/kit'
import Donut from '../components/charts/Donut'
import Pace from '../components/charts/Pace'
import Columns from '../components/charts/Columns'
import Calendar from '../components/charts/Calendar'
import {
  fmt, fmtSigned, monthTotals, monthTitle, monthName, monthShort, shiftMonth, dailyExpenses, cumulative, lastMonths,
  daysInMonth, thisMonth, today, cardOverview, dayShort, relDays, diffDays, ld, sv, debtStatus,
} from '../finance'

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const CHARTS = [{ value: 'ritmo', label: 'Ritmo' }, { value: 'meses', label: '6 meses' }, { value: 'dias', label: 'Por día' }]

export default function Resumen({ tx, accounts = [], balances = {}, getCat, month, setMonth, card, cardTx, cardPaid, people = [], goals = [], debts = [], onToggleOwed, onSettleAllOwed, onEditOwed, goTo, onSetupCard, onEdit, onDelete, onAdd }) {
  const [active, setActive] = useState(null)
  const [allCats, setAllCats] = useState(true)    // el gráfico de categorías se ve abierto de entrada
  const [mode, setModeState] = useState(() => ld('mf_resumen_mode', 'global'))
  const setMode = m => { setModeState(m); sv('mf_resumen_mode', m) }
  const [chart, setChartState] = useState(() => ld('mf_resumen_chart', 'ritmo'))
  const setChart = c => { setChartState(c); sv('mf_resumen_chart', c) }
  // «Te deben»: lo que elegiste la última vez; si no, los gastos normales (o la tarjeta, si solo por ahí te deben)
  const [owedView, setOwedView] = useState(() => {
    const due = src => people.some(p => p.items.some(t => t.src === src && !t.settled))
    return ld('mf_owed_view', !due('tx') && due('card') ? 'card' : 'tx')
  })
  const pickOwedView = v => { setOwedView(v); sv('mf_owed_view', v) }
  const isGlobal = mode === 'global'
  // En PC el resumen va al lado de otra columna: el desglose se muestra siempre (plegado dejaba un hueco). En el celular, plegado.
  const [wide, setWide] = useState(() => matchMedia('(min-width:900px)').matches)
  useEffect(() => {
    const mq = matchMedia('(min-width:900px)')
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const now = thisMonth()
  const T = useMemo(() => monthTotals(tx, month), [tx, month])
  const P = useMemo(() => monthTotals(tx, shiftMonth(month, -1)), [tx, month])
  const prevName = monthName(shiftMonth(month, -1))

  // ─── gasto por categoría ────────────────────────────────────────────────────
  const cats = useMemo(() => Object.entries(T.byCat)
    .map(([id, value]) => ({ id, value, ...getCat('expense', id) }))
    .sort((a, b) => b.value - a.value), [T, getCat])

  // ─── ritmo del mes ──────────────────────────────────────────────────────────
  const pace = useMemo(() => {
    const daily = dailyExpenses(tx, month)
    const prevCum = cumulative(dailyExpenses(tx, shiftMonth(month, -1)))
    const dim = daily.length
    const upto = month === now ? Number(today().slice(8)) : month < now ? dim : 0
    const cur = cumulative(daily).slice(0, upto)
    const proj = month === now && upto >= 3 ? Math.round((cur[upto - 1] / upto) * dim) : null
    const mine = cur[upto - 1] ?? 0
    const theirs = prevCum[Math.min(upto, prevCum.length) - 1] ?? 0
    return { daily, prevCum, cur, proj, mine, theirs, upto, dim }
  }, [tx, month, now])

  // ─── semana tipo (promedio por día de la semana, últimos 3 meses) ───────────
  const week = useMemo(() => {
    const sum = Array(7).fill(0), cnt = Array(7).fill(0)
    for (const k of [-2, -1, 0]) {
      const ym = shiftMonth(month, k)
      const [y, m] = ym.split('-').map(Number)
      const lim = ym === now ? Number(today().slice(8)) : ym > now ? 0 : daysInMonth(y, m)
      dailyExpenses(tx, ym).forEach((v, d) => {
        if (d >= lim) return
        const w = (new Date(y, m - 1, d + 1).getDay() + 6) % 7
        sum[w] += v; cnt[w]++
      })
    }
    const avg = sum.map((s, i) => (cnt[i] ? s / cnt[i] : 0))
    const top = avg.indexOf(Math.max(...avg))
    return { avg, top }
  }, [tx, month, now])

  const flow = useMemo(() => lastMonths(tx, month, 6), [tx, month])
  const recent = useMemo(() => [...tx].sort((a, b) => b.date.localeCompare(a.date) || Number(b.id) - Number(a.id)).slice(0, 5), [tx])
  const noData = !tx.length

  // ─── tarjeta ────────────────────────────────────────────────────────────────
  const co = card ? cardOverview(card, cardTx, cardPaid) : null
  const nextDue = co?.due[0]

  // Mes actual: lo que debes hoy en la tarjeta (solo lo tuyo, mismo número que la pestaña Tarjeta).
  // Otros meses: tus compras propias con tarjeta hechas ese mes.
  // Global (por defecto): todo lo que ha entrado y salido, sin importar el mes, menos lo tuyo en todos los cortes sin pagar.
  const isNow = month === now
  const G = useMemo(() => monthTotals(tx, ''), [tx]) // '' = todos los meses
  const B = isGlobal ? G : T
  const debtNow = isGlobal || isNow
  const cardOwn = debtNow && co ? co.debt : cardTx.filter(t => !t.who && t.date.startsWith(month)).reduce((a, t) => a + t.amount, 0)
  const withCard = B.bal - cardOwn

  const saved = B.inc > 0 ? Math.round((B.bal / B.inc) * 100) : null

  // ─── metas y deudas: lo apartado no está libre; una cuota que vence pronto se avisa aquí ─
  const apartado = goals.reduce((a, g) => a + g.saved, 0)
  const free = withCard - apartado
  const owing = useMemo(() => debts.map(d => ({ d, s: debtStatus(d, tx) })).filter(r => r.s.left > 0), [debts, tx])
  const owingTotal = owing.reduce((a, r) => a + r.s.left, 0)
  const urgent = owing.filter(r => r.s.state === 'late' || r.s.state === 'soon').sort((a, b) => a.s.due.localeCompare(b.s.due))[0]
  const expDelta = P.exp > 0 ? Math.round(((T.exp - P.exp) / P.exp) * 100) : null
  const shown = allCats ? cats : cats.slice(0, 3)

  // ─── análisis: un gráfico a la vez ───────────────────────────────────────────
  const analysis = {
    ritmo: {
      sub: 'Gasto acumulado día a día, contra el mes anterior',
      table: { head: ['Día', monthName(month), prevName], rows: pace.daily.map((_, d) => [d + 1, pace.cur[d] != null ? fmt(pace.cur[d]) : '—', pace.prevCum[d] != null ? fmt(pace.prevCum[d]) : '—']) },
      body: pace.upto > 0 && (pace.mine > 0 || pace.prevCum.at(-1) > 0) ? (
        <>
          <p className="insight">
            {pace.theirs > 0 ? (
              <>Llevas <b className="num">{fmt(pace.mine)}</b>, <b className={pace.mine <= pace.theirs ? 'pos' : 'neg'}>{fmt(Math.abs(pace.mine - pace.theirs))} {pace.mine <= pace.theirs ? 'menos' : 'más'}</b> que en {prevName} a esta altura.</>
            ) : (<>Llevas <b className="num">{fmt(pace.mine)}</b> gastados.</>)}
            {pace.proj != null && <> A este ritmo cerrarías cerca de <b className="num">{fmt(pace.proj)}</b>.</>}
          </p>
          <Pace cur={pace.cur} prev={pace.prevCum} days={pace.dim} proj={pace.proj} label={monthName(month)} prevLabel={prevName} />
          <Legend items={[{ label: monthName(month), color: 'var(--expense)' }, { label: prevName, color: 'var(--muted)', dash: true }, ...(pace.proj != null ? [{ label: 'Proyección', color: 'var(--text-2)', dash: true }] : [])]} />
        </>
      ) : <Empty Icon={TrendingUp} title="Aún no hay ritmo que mostrar">{month > now ? 'Este mes todavía no empieza.' : 'Cuando registres gastos este mes, aquí verás si vas más rápido o más lento que el anterior.'}</Empty>,
    },
    meses: {
      sub: 'Ingresos y gastos de los últimos 6 meses · toca un mes para verlo',
      table: { head: ['Mes', 'Ingresos', 'Gastos', 'Balance'], rows: flow.map(f => [monthTitle(f.ym), fmt(f.inc), fmt(f.exp), fmtSigned(f.inc - f.exp)]) },
      body: (
        <>
          <Columns data={flow.map(f => ({ key: f.ym, label: monthShort(f.ym), values: [f.inc, f.exp], bal: f.inc - f.exp }))}
            series={[{ name: 'Ingresos', color: 'var(--income)' }, { name: 'Gastos', color: 'var(--expense)' }]}
            selected={month} onPick={setMonth} title={d => monthTitle(d.key)} />
          <Legend items={[{ label: 'Ingresos', color: 'var(--income)' }, { label: 'Gastos', color: 'var(--expense)' }]} />
        </>
      ),
    },
    dias: {
      sub: 'Qué días gastas más · más intenso = más gastado',
      table: { head: ['Día', 'Gastado'], rows: pace.daily.map((v, d) => [d + 1, fmt(v)]) },
      body: (
        <>
          <Calendar ym={month} daily={pace.daily} />
          {Math.max(...week.avg) > 0 && (
            <div className="weekbox">
              <p className="insight">Los <b>{WEEKDAYS[week.top].toLowerCase()}</b> son tus días más caros: <b className="num">{fmt(week.avg[week.top])}</b> en promedio (últimos 3 meses).</p>
              <Columns data={week.avg.map((v, i) => ({ key: i, label: WEEKDAYS[i].slice(0, 3), values: [v] }))}
                series={[{ name: 'Promedio', color: 'var(--brass)' }]} selected={week.top} height={170} title={d => WEEKDAYS[d.key]} />
            </div>
          )}
        </>
      ),
    },
  }
  const A = analysis[chart] || analysis.ritmo

  // Desglose del saldo: abierto en PC, plegado en el celular
  const breakdown = (
    <div className="disclose-body">
      <Seg full label="Qué contar" value={mode} onChange={setMode}
        options={[{ value: 'global', label: 'Todo el tiempo' }, { value: 'month', label: `Solo ${monthName(month)}` }]} />
      <div className="ledger">
        <div className="lrow"><span className="lbl">Entró</span><i className="leader" /><span className="val num pos">+{fmt(B.inc)}</span></div>
        <div className="lrow"><span className="lbl">Salió</span><i className="leader" />
          {!isGlobal && expDelta !== null && <span className={`delta ${expDelta <= 0 ? 'good' : 'bad'}`}>{expDelta <= 0 ? <TrendingDown aria-hidden="true" /> : <TrendingUp aria-hidden="true" />}{Math.abs(expDelta)}% vs {prevName}</span>}
          <span className="val num neg">−{fmt(B.exp)}</span></div>
        {B.lent > 0 && <div className="lrow"><span className="lbl">Pagaste por otras personas</span><i className="leader" /><span className="val num neg">−{fmt(B.lent)}</span></div>}
        {B.back > 0 && <div className="lrow"><span className="lbl">Te devolvieron</span><i className="leader" /><span className="val num pos">+{fmt(B.back)}</span></div>}
        {B.borrowed > 0 && <div className="lrow"><span className="lbl">Te prestaron</span><i className="leader" /><span className="val num pos">+{fmt(B.borrowed)}</span></div>}
        {B.repaid > 0 && <div className="lrow"><span className="lbl">Abonaste a deudas</span><i className="leader" /><span className="val num neg">−{fmt(B.repaid)}</span></div>}
        <div className="lrow total"><span className="lbl">Tienes</span><i className="leader" /><span className={`val num ${B.bal >= 0 ? 'pos' : 'neg'}`}>{fmtSigned(B.bal)}</span></div>
        <div className="lrow"><span className="lbl">{debtNow ? 'Debes en la tarjeta (solo lo tuyo)' : 'Compraste con tarjeta (solo lo tuyo)'}</span><i className="leader" /><span className="val num neg">−{fmt(cardOwn)}</span></div>
        <div className="lrow total"><span className="lbl">Te quedan después de la tarjeta</span><i className="leader" /><span className={`val num ${withCard >= 0 ? 'pos' : 'neg'}`}>{fmtSigned(withCard)}</span></div>
        {isGlobal && apartado > 0 && (
          <>
            <div className="lrow"><span className="lbl">Apartado en metas</span><i className="leader" /><span className="val num">−{fmt(apartado)}</span></div>
            <div className="lrow total"><span className="lbl">Libre para gastar</span><i className="leader" /><span className={`val num ${free >= 0 ? 'pos' : 'neg'}`}>{fmtSigned(free)}</span></div>
          </>
        )}
      </div>
      <p className="muted small">{isGlobal ? 'Todo lo que ha entrado menos todo lo que ha salido, desde el primer movimiento.' : `Solo los ingresos y gastos de ${monthTitle(month)}.`}</p>
    </div>
  )

  return (
    <div className="view">
      <header className="pagehead rise"><div><h1>Inicio</h1><p>Así va tu dinero hoy.</p></div></header>

      {noData && (
        <div className="panel rise" style={{ '--i': 0, marginBottom: 16 }}>
          <Empty Icon={Wallet} title="Empieza anotando tu primer movimiento"
            action={<button className="btn btn-brass" onClick={onAdd}>Registrar gasto o ingreso</button>}>
            Anota lo que te entra y lo que gastas. Con eso verás cuánto tienes, en qué se va y cómo vas frente al mes pasado.
          </Empty>
        </div>
      )}

      <div className="home-top">
        {/* El número principal: cuánto tienes. Lo demás, plegado. */}
        <section className="panel hero rise" style={{ '--i': 1 }} aria-labelledby="hero-h">
          <span className="hero-lbl" id="hero-h">{isGlobal ? 'Tienes en total' : `Te quedó en ${monthName(month)}`}</span>
          <b className={`display hero-num ${B.bal < 0 ? 'neg' : ''}`}><Money value={B.bal} /></b>
          <p className="hero-sub">
            {cardOwn > 0
              ? <>Después de pagar la tarjeta te quedan <b className={`num ${withCard < 0 ? 'neg' : ''}`}>{fmtSigned(withCard)}</b></>
              : 'No debes nada en la tarjeta.'}
          </p>
          {saved !== null && <span className={`delta ${saved >= 0 ? 'good' : 'bad'}`}><PiggyBank aria-hidden="true" />{saved >= 0 ? `Ahorraste el ${saved}% de lo que entró` : 'Gastaste más de lo que entró'}</span>}

          {wide
            ? <div className="disclose"><h3 className="disclose-h">Cómo se calcula</h3>{breakdown}</div>
            : <details className="disclose"><summary>Ver cómo se calcula<ChevronDown aria-hidden="true" /></summary>{breakdown}</details>}
        </section>

        <div className="home-aside">
          <button className="panel cardsum rise" style={{ '--i': 2 }} onClick={() => (card ? goTo('tarjeta') : onSetupCard())}>
            <span className="cw-ico" aria-hidden="true"><CreditCard /></span>
            {!card ? (
              <span className="cardsum-txt">
                <b>Controla tu tarjeta de crédito</b>
                <small>Pon tu día de corte y de pago para saber cuánto pagas tú.</small>
              </span>
            ) : nextDue ? (
              <span className="cardsum-txt">
                <small>Tarjeta · pagas el {dayShort(nextDue.pay)}</small>
                <b className="display num"><Money value={nextDue.own} /></b>
                <small className={diffDays(today(), nextDue.pay) < 0 ? 'neg' : 'warn'}>{diffDays(today(), nextDue.pay) < 0 ? 'Vencido ' : 'Vence '}{relDays(diffDays(today(), nextDue.pay))}</small>
              </span>
            ) : (
              <span className="cardsum-txt">
                <small>Tarjeta al día · cierra {relDays(co.daysToCut)}</small>
                <b className="display num"><Money value={co.open.own} /></b>
                <small>llevas en este ciclo (solo lo tuyo)</small>
              </span>
            )}
            <ChevronRight className="chev" aria-hidden="true" />
          </button>

          {(goals.length > 0 || owing.length > 0) && (
            <button className="panel cardsum rise" style={{ '--i': 2 }} onClick={() => goTo('metas', urgent || !goals.length ? 'deudas' : 'ahorros')}>
              <span className="cw-ico" aria-hidden="true">{urgent || !goals.length ? <HandCoins /> : <PiggyBank />}</span>
              {urgent ? (
                <span className="cardsum-txt">
                  <small>Cuota de {urgent.d.name}</small>
                  <b className="display num"><Money value={Math.min(urgent.d.quota || urgent.s.left, urgent.s.left)} /></b>
                  <small className={urgent.s.state === 'late' ? 'neg' : 'warn'}>{urgent.s.state === 'late' ? `Atrasada desde el ${dayShort(urgent.s.due)}` : `Vence ${relDays(diffDays(today(), urgent.s.due))}`}</small>
                </span>
              ) : goals.length ? (
                <span className="cardsum-txt">
                  <small>Apartado en tus metas</small>
                  <b className="display num"><Money value={apartado} /></b>
                  <small>{owing.length ? `Y debes ${fmt(owingTotal)} en préstamos` : `Te quedan libres ${fmtSigned(free)}`}</small>
                </span>
              ) : (
                <span className="cardsum-txt">
                  <small>Debes en préstamos</small>
                  <b className="display num"><Money value={owingTotal} /></b>
                  <small>{owing.length === 1 ? owing[0].d.name : `En ${owing.length} deudas`}</small>
                </span>
              )}
              <ChevronRight className="chev" aria-hidden="true" />
            </button>
          )}

          <OwedPanel people={people} view={owedView} onView={pickOwedView} card={card} accounts={accounts} getCat={getCat} onToggle={onToggleOwed} onSettleAll={onSettleAllOwed} onEdit={onEditOwed} style={{ '--i': 3 }} />

          {accounts.length > 0 && (
            <section className="panel rise" style={{ '--i': 3 }} aria-labelledby="where-h">
              <div className="panel-h"><h3 id="where-h">Tus cuentas</h3><span className="spacer" />
                <button className="btn btn-ghost btn-sm" onClick={() => goTo('movimientos')}>Ver todo<ArrowRight aria-hidden="true" /></button>
              </div>
              <div className="accstrip">
                {accounts.map(a => (
                  <button key={a.id} className="acccard" style={{ '--ac': a.color }} onClick={() => goTo('movimientos', { acc: a.id })} aria-label={`${a.name}: ${fmtSigned(balances[a.id] || 0)}. Ver sus movimientos`}>
                    <span className="acccard-h"><i className="dot" style={{ background: a.color }} aria-hidden="true" />{a.name}</span>
                    <b className={`num ${(balances[a.id] || 0) < 0 ? 'neg' : ''}`}>{fmtSigned(balances[a.id] || 0)}</b>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Tu mes: en qué se fue y cómo vas */}
      <div className="sechead rise" style={{ '--i': 4 }}>
        <h2>Tu mes</h2>
        <MonthSwitch month={month} setMonth={setMonth} />
      </div>

      <div className="grid g2">
        <ChartPanel className="rise" style={{ '--i': 5 }} title="¿En qué se fue el dinero?" sub={cats.length ? `${fmt(T.exp)} en ${cats.length} categoría${cats.length !== 1 ? 's' : ''}` : ''}
          table={{ head: ['Categoría', 'Gastado', '% del total'], rows: cats.map(c => [c.name, fmt(c.value), Math.round((c.value / T.exp) * 100) + '%']) }}>
          {cats.length === 0 ? (
            <Empty Icon={ReceiptText} title={`Sin gastos en ${monthName(month)}`}>Cuando registres gastos verás aquí en qué categorías se va tu plata.</Empty>
          ) : (
            <>
              <div className={allCats ? 'donut-row' : ''}>
                {allCats && <Donut data={cats} total={T.exp} active={active} setActive={setActive} onPick={id => goTo('movimientos', { cat: id, type: 'expense', month })} />}
                <ol className="rank">
                  {shown.map(c => (
                    <li key={c.id}>
                      <button onPointerEnter={() => setActive(c.id)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(c.id)} onBlur={() => setActive(null)}
                        onClick={() => goTo('movimientos', { cat: c.id, type: 'expense', month })} className={active && active !== c.id ? 'dim' : ''}
                        aria-label={`${c.name}: ${fmt(c.value)}, ${Math.round((c.value / T.exp) * 100)}% del gasto. Ver movimientos`}>
                        <span className="rank-top"><i style={{ background: c.color }} />{c.name}<em className="num">{fmt(c.value)}</em></span>
                        <span className="rank-bar"><b style={{ width: `${(c.value / cats[0].value) * 100}%`, background: c.color }} /></span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
              <button className="btn btn-ghost more-btn" onClick={() => setAllCats(v => !v)} aria-expanded={allCats}>
                {allCats ? 'Ver menos' : cats.length > 3 ? `Ver las ${cats.length} categorías y el gráfico` : 'Ver el gráfico'}
                <ChevronDown aria-hidden="true" style={{ transform: allCats ? 'rotate(180deg)' : 'none' }} />
              </button>
            </>
          )}
        </ChartPanel>

        <ChartPanel className="rise" style={{ '--i': 6 }} title="Análisis" sub={A.sub} table={A.table}
          top={<Tabs label="Tipo de análisis" value={chart} onChange={setChart} options={CHARTS} />}>
          <div role="tabpanel" key={chart}>{A.body}</div>
        </ChartPanel>
      </div>

      <section className="panel rise" style={{ '--i': 7 }} aria-labelledby="recent-h">
        <div className="panel-h"><h3 id="recent-h">Últimos movimientos</h3><span className="spacer" />{recent.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => goTo('movimientos', {})}>Ver todos<ArrowRight aria-hidden="true" /></button>}</div>
        {recent.length === 0 ? (
          <Empty Icon={ReceiptText} title="Todavía no hay movimientos" action={<button className="btn btn-brass" onClick={onAdd}>Registrar el primero</button>}>
            Aquí verás lo último que entró o salió.
          </Empty>
        ) : (
          <div className="txlist">
            {recent.map((t, i) => <TxRow key={t.id} i={i} tx={t} cat={getCat(t.type, t.category)} account={accounts.find(a => a.id === t.account)} onEdit={onEdit} onDelete={onDelete} onSettle={onToggleOwed} />)}
          </div>
        )}
      </section>
    </div>
  )
}
