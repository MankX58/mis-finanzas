import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ArrowRight, ChevronDown, ChevronRight, CreditCard, HandCoins, PiggyBank, TrendingDown, TrendingUp, ReceiptText, Wallet } from 'lucide-react'
import { MonthSwitch } from '../components/MonthHead'
import TxRow from '../components/TxRow'
import OwedPanel from '../components/Owed'
import { Empty, Money } from '../components/ui'
import { ChartPanel } from '../components/charts/kit'
import Donut from '../components/charts/Donut'
import {
  fmt, fmtSigned, monthTotals, monthName, shiftMonth, today, cardOverview, dayShort, relDays, diffDays, ld, sv, debtStatus,
} from '../finance'

// Los gráficos de análisis llegan después de la pantalla: Inicio se pinta sin esperarlos.
const Analysis = lazy(() => import('../components/Analysis'))
const ChartSkeleton = () => <div className="panel skeleton" aria-hidden="true"><i /><i /><i className="sk-chart" /></div>

export default function Resumen({ tx, accounts = [], balances = {}, balance, free, getCat, month, setMonth, card, cardTx, cardPaid, people = [], goals = [], debts = [], onToggleOwed, onSettleAllOwed, onEditOwed, goTo, onSetupCard, onEdit, onDelete, onAdd }) {
  const [active, setActive] = useState(null)
  const [allCats, setAllCats] = useState(true)    // el gráfico de categorías se ve abierto de entrada
  // «Te deben»: lo que elegiste la última vez; si no, los gastos normales (o la tarjeta, si solo por ahí te deben)
  const [owedView, setOwedView] = useState(() => {
    const due = src => people.some(p => p.items.some(t => t.src === src && !t.settled))
    return ld('mf_owed_view', !due('tx') && due('card') ? 'card' : 'tx')
  })
  const pickOwedView = v => { setOwedView(v); sv('mf_owed_view', v) }
  // En PC el desglose se ve abierto (plegado dejaba un hueco junto a la otra columna) y el análisis se carga solo.
  // En el celular, el desglose va plegado y el análisis espera a que lo pidas.
  const [wide, setWide] = useState(() => matchMedia('(min-width:900px)').matches)
  useEffect(() => {
    const mq = matchMedia('(min-width:900px)')
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const [showAnalysis, setShowAnalysis] = useState(false)
  const T = useMemo(() => monthTotals(tx, month), [tx, month])
  const P = useMemo(() => monthTotals(tx, shiftMonth(month, -1)), [tx, month])
  const prevName = monthName(shiftMonth(month, -1))

  // ─── gasto por categoría ────────────────────────────────────────────────────
  const cats = useMemo(() => Object.entries(T.byCat)
    .map(([id, value]) => ({ id, value, ...getCat('expense', id) }))
    .sort((a, b) => b.value - a.value), [T, getCat])

  const recent = useMemo(() => [...tx].sort((a, b) => b.date.localeCompare(a.date) || Number(b.id) - Number(a.id)).slice(0, 5), [tx])
  const noData = !tx.length
  const blank = noData && free.total === 0   // sin nada anotado, «$0 al día» no dice nada: solo la invitación de arriba

  // ─── tarjeta ────────────────────────────────────────────────────────────────
  const co = card ? cardOverview(card, cardTx, cardPaid) : null
  const nextDue = co?.due[0]

  // ─── metas y deudas: lo apartado no está libre; una cuota que vence pronto se avisa aquí ─
  const apartado = free.saved
  const owing = useMemo(() => debts.map(d => ({ d, s: debtStatus(d, tx) })).filter(r => r.s.left > 0), [debts, tx])
  const owingTotal = owing.reduce((a, r) => a + r.s.left, 0)
  const urgent = owing.filter(r => r.s.state === 'late' || r.s.state === 'soon').sort((a, b) => a.s.due.localeCompare(b.s.due))[0]
  const expDelta = P.exp > 0 ? Math.round(((T.exp - P.exp) / P.exp) * 100) : null
  const shown = allCats ? cats : cats.slice(0, 3)

  // ─── desglose de «Libre para gastar»: una línea por resta, con el mismo número que la barra del PC ───
  const short = free.free < 0
  const topCat = cats[0]
  const breakdown = (
    <div className="disclose-body">
      <div className="ledger">
        <div className="lrow"><span className="lbl">Tienes en total{accounts.length > 0 ? ' (tus cuentas)' : ''}</span><i className="leader" /><span className="val num">{fmtSigned(free.total)}</span></div>
        {card && <div className="lrow"><span className="lbl">Lo tuyo en la tarjeta, sin pagar</span><i className="leader" /><span className="val num out">−{fmt(free.cardOwn)}</span></div>}
        {free.quotas > 0 && <div className="lrow"><span className="lbl">Cuotas que vencen antes del {dayShort(free.next)}</span><i className="leader" /><span className="val num out">−{fmt(free.quotas)}</span></div>}
        {free.saved > 0 && <div className="lrow"><span className="lbl">Apartado en metas</span><i className="leader" /><span className="val num out">−{fmt(free.saved)}</span></div>}
        <div className="lrow total"><span className="lbl">Libre para gastar</span><i className="leader" /><span className="val num">{fmtSigned(free.free)}</span></div>
        {!short && <div className="lrow"><span className="lbl">Repartido en {free.days} día{free.days !== 1 ? 's' : ''}, hasta el {dayShort(free.next)}</span><i className="leader" /><span className="val num">{fmt(free.perDay)} al día</span></div>}
      </div>
      <p className="muted small">
        {free.source === 'auto' ? `El ${dayShort(free.next)} suele entrarte plata (lo vemos en tus ingresos). ` : free.source === 'manual' ? `Tu próximo ingreso: el ${dayShort(free.next)}, como lo pusiste en Ajustes. ` : 'Aún no vemos un ingreso que se repita: contamos hasta fin de mes. '}
        <button type="button" className="linkish" onClick={() => { sv('mf_ajustes_view', 'privacidad'); goTo('ajustes') }}>Cambiar cuándo te pagan</button>
      </p>
    </div>
  )

  return (
    <div className="view">
      <header className="pagehead rise"><div><h1>Inicio</h1><p>Así va tu dinero hoy.</p></div></header>

      {noData && (
        <div className="panel rise" style={{ '--i': 0, marginBottom: 16 }}>
          <Empty Icon={Wallet} title="Empieza por lo que tienes hoy"
            action={<><button className="btn btn-brass" onClick={onAdd}>Registrar un gasto o ingreso</button>
              <button className="btn btn-ghost" onClick={() => { sv('mf_ajustes_view', 'cuentas'); goTo('ajustes') }}>Anotar mis cuentas</button></>}>
            Anota cuánto hay en tus cuentas o tu primer movimiento. Con eso la app te dice cuánto puedes gastar al día sin quedarte corto.
          </Empty>
        </div>
      )}

      <div className="home-top">
        {/* El número principal: cuánto puedes gastar sin quedarte corto hasta que te vuelva a entrar plata. */}
        {!blank && <section className="hero rise" style={{ '--i': 1 }} aria-labelledby="hero-h">
          <h2 className="hero-lbl" id="hero-h">Libre para gastar</h2>
          <b className="display hero-num"><Money value={free.free} /></b>
          {short ? (
            <p className="hero-sub">Vas justo: te faltan <b className="num">{fmt(-free.free)}</b> para llegar al {dayShort(free.next)}.
              {topCat && <> Lo que más ha pesado este mes es <button type="button" className="linkish" onClick={() => goTo('movimientos', { cat: topCat.id, type: 'expense', month })}>{topCat.name}</button>.</>}</p>
          ) : (
            <p className="hero-sub">≈ <b className="num">{fmt(free.perDay)}</b> al día hasta el {dayShort(free.next)} ({free.days} día{free.days !== 1 ? 's' : ''})</p>
          )}
          <p className="hero-have">Tienes <b className="num">{fmtSigned(balance)}</b>{free.cardOwn > 0 ? <> · de la tarjeta, lo tuyo: <b className="num">{fmt(free.cardOwn)}</b></> : null}</p>
          {wide
            ? <div className="disclose"><h3 className="disclose-h">Cómo se calcula</h3>{breakdown}</div>
            : <details className="disclose"><summary>Ver cómo se calcula<ChevronDown aria-hidden="true" /></summary>{breakdown}</details>}
        </section>}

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
                  <small>{owing.length ? `Y debes ${fmt(owingTotal)} en préstamos` : 'Ya no cuenta en lo libre para gastar'}</small>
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
              <div className="panel-h"><h2 id="where-h">Tus cuentas</h2><span className="spacer" />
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

      {/* Sin nada anotado, una sola invitación arriba: «Tu mes» vacío no dice nada */}
      {!noData && <>
      {/* Tu mes: cuánto entró y salió, en qué se fue y cómo vas */}
      <div className="sechead rise" style={{ '--i': 4 }}>
        <h2>Tu mes</h2>
        <MonthSwitch month={month} setMonth={setMonth} />
      </div>
      <dl className="monthstrip rise" style={{ '--i': 4 }}>
        <div><dt>Entró</dt><dd className="num">+{fmt(T.inc + T.back + T.borrowed)}</dd></div>
        <div><dt>Salió</dt><dd className="num out">−{fmt(T.exp + T.lent + T.repaid)}
          {expDelta !== null && <span className={`delta ${expDelta <= 0 ? 'good' : 'bad'}`}>{expDelta <= 0 ? <TrendingDown aria-hidden="true" /> : <TrendingUp aria-hidden="true" />}{Math.abs(expDelta)}% en gastos vs {prevName}</span>}</dd></div>
        <div><dt>Te quedó</dt><dd className="num">{fmtSigned(T.bal)}</dd></div>
      </dl>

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

        {wide || showAnalysis
          ? <Suspense fallback={<ChartSkeleton />}><Analysis tx={tx} month={month} setMonth={setMonth} style={{ '--i': 6 }} /></Suspense>
          : <button className="panel analysis-open" onClick={() => setShowAnalysis(true)}><TrendingUp aria-hidden="true" /><span><b>Ver análisis del mes</b><small>Ritmo de gasto, últimos 6 meses y qué días gastas más</small></span><ChevronRight className="chev" aria-hidden="true" /></button>}
      </div>

      <section className="panel rise" style={{ '--i': 7 }} aria-labelledby="recent-h">
        <div className="panel-h"><h2 id="recent-h">Últimos movimientos</h2><span className="spacer" /><button className="btn btn-ghost btn-sm" onClick={() => goTo('movimientos', {})}>Ver todos<ArrowRight aria-hidden="true" /></button></div>
        <div className="txlist">
          {recent.map((t, i) => <TxRow key={t.id} i={i} tx={t} cat={getCat(t.type, t.category)} account={accounts.find(a => a.id === t.account)} onEdit={onEdit} onDelete={onDelete} onSettle={onToggleOwed} />)}
        </div>
      </section>
      </>}
    </div>
  )
}
