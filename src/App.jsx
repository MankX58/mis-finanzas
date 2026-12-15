import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Undo2 } from 'lucide-react'
import Nav, { TABS } from './components/Nav'
import { Brand, Avatar } from './components/ui'
import { TxSheet, BudgetSheet, CatSheet, CardSetupSheet, CardTxSheet, AccountSheet, GoalSheet, DebtSheet, lastAccount } from './components/Sheets'
import Resumen from './views/Resumen'
import Movimientos from './views/Movimientos'
import Tarjeta from './views/Tarjeta'
import Presupuesto from './views/Presupuesto'
import Ajustes from './views/Ajustes'
import Metas from './views/Metas'
import { thisMonth, monthTotals, peopleSummary, personKey, setPersonCycleSettled, accountBalances, cardOverview, setCutPayment, CARD_CAT, dayShort, fmt, today, debtStatus, ld, sv } from './finance'

const NO_FILTERS = { q: '', type: '', cat: '', month: '', acc: '' }
// Abonos a deudas y plata de préstamos: movimientos con `debt` y esta categoría fija (no es de las tuyas).
const DEBT_CAT = { expense: { id: 'deuda', name: 'Abono a deuda', color: '#e8b04b' }, income: { id: 'deuda', name: 'Préstamo recibido', color: '#e8b04b' } }
// La pestaña vive en la URL (#tarjeta…): el botón Atrás de Android vuelve a la anterior en vez de cerrar la app.
const tabFromHash = () => { const h = location.hash.slice(1); return TABS.some(t => t.id === h) ? h : 'resumen' }

export default function App({ user, initial, onChange, onSignOut }) {
  const [tab, setTabState] = useState(tabFromHash)
  const setTab = useCallback(t => {
    if (t !== tabFromHash()) history.pushState(null, '', '#' + t)
    setTabState(t)
  }, [])
  useEffect(() => {
    const onPop = () => setTabState(tabFromHash())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const [month, setMonth] = useState(thisMonth())
  const [filters, setFilters] = useState(NO_FILTERS)

  const [tx, setTx] = useState(initial.tx)
  const [budgets, setBudgets] = useState(initial.budgets)
  const [cats, setCats] = useState(initial.cats)
  const [card, setCard] = useState(initial.card)
  const [cardTx, setCardTx] = useState(initial.cardTx)
  const [cardPaid, setCardPaid] = useState(initial.cardPaid)
  const [owedArchived, setOwedArchived] = useState(initial.owedArchived || {})   // «Me deben»: true = archivado a mano, false = dejado a la vista
  const [accounts, setAccounts] = useState(initial.accounts || [])     // opcional: sin cuentas, todo se ve como siempre
  const [transfers, setTransfers] = useState(initial.transfers || [])
  const [debts, setDebts] = useState(initial.debts || [])             // lo que debes tú (préstamos, ICETEX…)
  const [goals, setGoals] = useState(initial.goals || [])             // metas de ahorro: plata apartada, no gastada
  const [metasView, setMetasViewState] = useState(() => ld('mf_metas_view', 'ahorros'))
  const setMetasView = v => { setMetasViewState(v); sv('mf_metas_view', v) }
  const [fresh, setFresh] = useState(null)             // deuda o meta que se acaba de completar: se celebra una vez

  // hojas: null = cerrada · { ... } = abierta
  const [txSheet, setTxSheet] = useState(null)         // { id } · { transferId }
  const [accSheet, setAccSheet] = useState(null)       // { account }
  const [budgetSheet, setBudgetSheet] = useState(null) // { budget }
  const [catSheet, setCatSheet] = useState(null)       // { type, cat? }
  const [cardSheet, setCardSheet] = useState(false)
  const [cardTxSheet, setCardTxSheet] = useState(null) // { id }
  const [goalSheet, setGoalSheet] = useState(null)     // { mode: 'new' | 'edit' | 'move', id? }
  const [debtSheet, setDebtSheet] = useState(null)     // { mode: 'new' | 'edit' | 'pay', id? }
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(0)

  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    // deudas y metas solo viajan si hay alguna: quien no las usa guarda exactamente lo mismo que antes
    onChange({ tx, budgets, cats, card, cardTx, cardPaid, owedArchived, accounts, transfers, ...(debts.length && { debts }), ...(goals.length && { goals }) })
  }, [tx, budgets, cats, card, cardTx, cardPaid, owedArchived, accounts, transfers, debts, goals]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { window.scrollTo({ top: 0 }) }, [tab])

  const getCat = useCallback((type, id) => cats[type]?.find(c => c.id === id) || (id === 'deuda' && DEBT_CAT[type]) || (id === CARD_CAT.id && CARD_CAT) || { id, name: 'Sin categoría', color: '#8c919b' }, [cats])
  // Quién te debe: compras de la tarjeta y gastos normales que pagaste por otra persona (`src` dice de dónde viene).
  const people = useMemo(() => peopleSummary([
    ...cardTx.filter(t => t.who).map(t => ({ ...t, src: 'card' })),
    ...tx.filter(t => t.who).map(t => ({ ...t, src: 'tx' })),
  ]), [cardTx, tx])
  const canonWho = w => people.find(p => p.key === personKey(w))?.name || w   // «mamá» y «Mamá» son la misma persona
  const balance = useMemo(() => monthTotals(tx, '').bal, [tx]) // saldo total, todos los meses
  const balances = useMemo(() => accountBalances(accounts, tx, transfers), [accounts, tx, transfers])
  const brandShare = useMemo(() => {                 // el logo vive: su corte es la parte de otros en el ciclo abierto
    if (!card) return undefined
    const { own, ext } = cardOverview(card, cardTx, cardPaid).open
    return own + ext ? ext / (own + ext) : undefined
  }, [card, cardTx, cardPaid])
  const unassigned = useMemo(() => tx.filter(t => !accounts.some(a => a.id === t.account)).length, [tx, accounts])

  const say = (msg, undo) => {
    clearTimeout(toastTimer.current)
    setToast({ msg, undo, n: Date.now() })
    toastTimer.current = setTimeout(() => setToast(null), 6000)
  }
  const goTo = (t, patch) => {
    if (t === 'movimientos') setFilters({ ...NO_FILTERS, ...(patch || {}) })
    if (t === 'metas' && patch) setMetasView(patch)
    setTab(t)
  }

  // ─── movimientos ───────────────────────────────────────────────────────────
  const saveTx = t => {
    if (t.who) t = { ...t, who: canonWho(t.who) }
    if (t.id) setTx(p => p.map(x => (x.id === t.id ? { ...x, ...t } : x)))
    else setTx(p => [...p, { ...t, id: Date.now().toString() }])
    setTxSheet(null)
    say(t.id ? 'Movimiento actualizado' : t.who ? `Anotado: ${t.who} te debe ${fmt(t.amount)}` : 'Movimiento guardado')
  }
  const deleteTx = id => {
    const gone = tx.find(t => t.id === id)
    setTx(p => p.filter(t => t.id !== id))
    setTxSheet(null)
    say('Movimiento eliminado', () => setTx(p => [...p, gone]))
  }

  // ─── transferencias entre cuentas ────────────────────────────────────────────
  const saveTransfer = t => {
    if (t.id) setTransfers(p => p.map(x => (x.id === t.id ? { ...x, ...t } : x)))
    else setTransfers(p => [...p, { ...t, id: Date.now().toString() }])
    setTxSheet(null)
    say(t.id ? 'Transferencia actualizada' : 'Dinero movido entre cuentas')
  }
  const deleteTransfer = id => {
    const gone = transfers.find(t => t.id === id)
    setTransfers(p => p.filter(t => t.id !== id))
    setTxSheet(null)
    say('Transferencia eliminada', () => setTransfers(p => [...p, gone]))
  }

  // ─── cuentas ─────────────────────────────────────────────────────────────────
  const saveAccount = ({ id, name, color, initial, assign }) => {
    if (id) {
      setAccounts(p => p.map(a => (a.id === id ? { ...a, name, color, initial } : a)))
      say(`Cuenta «${name}» actualizada`)
    } else {
      const nid = 'a' + Date.now()
      setAccounts(p => [...p, { id: nid, name, color, initial }])
      if (assign) setTx(p => p.map(t => (accounts.some(a => a.id === t.account) ? t : { ...t, account: nid })))
      say(accounts.length ? `Cuenta «${name}» creada` : `Cuenta «${name}» creada · ahora cada movimiento puede ir a una cuenta`)
    }
    setAccSheet(null)
  }
  const deleteAccount = id => {
    const gone = accounts.find(a => a.id === id)
    const prevTx = tx, prevTransfers = transfers
    const used = tx.filter(t => t.account === id).length
    setAccounts(p => p.filter(a => a.id !== id))
    setTx(p => p.map(t => (t.account === id ? { ...t, account: undefined } : t)))       // los movimientos no se borran
    setTransfers(p => p.filter(t => t.from !== id && t.to !== id))
    setAccSheet(null)
    if (filters.acc === id) setFilters(f => ({ ...f, acc: '' }))
    say(used ? `«${gone.name}» eliminada · ${used} movimiento${used > 1 ? 's quedan' : ' queda'} «Sin cuenta»` : `«${gone.name}» eliminada`,
      () => { setAccounts(p => [...p, gone]); setTx(prevTx); setTransfers(prevTransfers) })
  }

  // ─── presupuestos ──────────────────────────────────────────────────────────
  const saveBudget = ({ category, amount }) => {
    setBudgets(p => p.some(b => b.category === category)
      ? p.map(b => (b.category === category ? { ...b, amount } : b))
      : [...p, { id: Date.now().toString(), category, amount }])
    setBudgetSheet(null)
    say('Presupuesto guardado')
  }
  const deleteBudget = id => {
    const gone = budgets.find(b => b.id === id)
    setBudgets(p => p.filter(b => b.id !== id))
    setBudgetSheet(null)
    say('Presupuesto eliminado', () => setBudgets(p => [...p, gone]))
  }

  // ─── categorías ────────────────────────────────────────────────────────────
  const saveCat = ({ id, type, name, color }) => {
    if (id) setCats(p => ({ ...p, [type]: p[type].map(c => (c.id === id ? { ...c, name, color } : c)) }))
    else setCats(p => ({ ...p, [type]: [...(p[type] || []), { id: 'c' + Date.now(), name, color }] }))
    setCatSheet(null)
    say(id ? `Categoría «${name}» actualizada` : `Categoría «${name}» creada`)
  }
  const deleteCat = (type, id) => {
    const gone = cats[type].find(c => c.id === id)
    const used = tx.filter(t => t.type === type && t.category === id).length
    setCats(p => ({ ...p, [type]: p[type].filter(c => c.id !== id) }))
    setCatSheet(null)
    say(used ? `«${gone.name}» eliminada · ${used} movimiento${used > 1 ? 's' : ''} quedan sin categoría` : `«${gone.name}» eliminada`,
      () => setCats(p => ({ ...p, [type]: [...p[type], gone] })))
  }

  // ─── tarjeta ───────────────────────────────────────────────────────────────
  const saveCard = c => { setCard(c); setCardSheet(false); say('Tarjeta guardada') }
  const saveCardTx = t => {
    const who = canonWho(t.who)
    if (t.id) setCardTx(p => p.map(x => (x.id === t.id ? { ...x, ...t, who } : x)))
    else setCardTx(p => [...p, { ...t, who, id: Date.now().toString() }])
    setCardTxSheet(null)
    say(t.id ? 'Compra actualizada' : t.who ? `Anotado: ${who} te debe esta compra` : 'Compra guardada')
  }
  const deleteCardTx = id => {
    const gone = cardTx.find(t => t.id === id)
    setCardTx(p => p.filter(t => t.id !== id))
    setCardTxSheet(null)
    say('Compra eliminada', () => setCardTx(p => [...p, gone]))
  }
  const toggleSettled = id => setCardTx(p => p.map(t => (t.id === id ? { ...t, settled: !t.settled } : t)))
  const settlePerson = (key, value, cut) => {
    setCardTx(p => setPersonCycleSettled(p, key, value, card.cutDay, cut))
    say(value ? 'Cuentas de este ciclo saldadas ✓' : 'Cuentas de este ciclo reabiertas')
  }
  // ─── lo que te deben (tarjeta + gastos normales) ─────────────────────────────
  // Un gasto cobrado vuelve a tu saldo el día que lo marcas; una compra de la tarjeta cobrada no toca tus cuentas.
  const toggleOwed = item => {
    if (item.src === 'card') return toggleSettled(item.id)
    const on = !item.settled
    setTx(p => p.map(t => (t.id === item.id ? { ...t, settled: on || undefined, settledOn: on ? today() : undefined } : t)))
    say(on ? `${item.who} te pagó ${fmt(item.amount)} · volvió a tu saldo` : `Otra vez pendiente: ${item.who} te debe ${fmt(item.amount)}`)
  }
  // `src` ('tx' | 'card') salda solo esa parte; sin él, todo lo que te debe esa persona.
  const settleAllOwed = (key, src) => {
    const prevTx = tx, prevCard = cardTx
    const due = t => !t.settled && t.who && personKey(t.who) === key
    const back = src === 'card' ? 0 : tx.filter(due).reduce((a, t) => a + t.amount, 0)
    if (src !== 'card') setTx(p => p.map(t => (due(t) ? { ...t, settled: true, settledOn: today() } : t)))
    if (src !== 'tx') setCardTx(p => p.map(t => (due(t) ? { ...t, settled: true } : t)))
    const name = people.find(p => p.key === key)?.name
    say(back ? `${name} te pagó · +${fmt(back)} a tu saldo` : src ? `${name} te pagó lo de la tarjeta` : `${name} te pagó todo`, () => { setTx(prevTx); setCardTx(prevCard) })
  }
  const editOwed = item => (item.src === 'card' ? setCardTxSheet({ id: item.id }) : setTxSheet({ id: item.id }))

  const archiveCut = (cut, value) => {
    const prev = owedArchived[cut]
    setOwedArchived(p => ({ ...p, [cut]: value }))
    say(value ? `Corte del ${dayShort(cut)} archivado` : `Corte del ${dayShort(cut)} a la vista`, () => setOwedArchived(p => ({ ...p, [cut]: prev })))
  }
  const autoArchived = cut => say(`Ya te pagaron todo el corte del ${dayShort(cut)}: lo archivé`, () => setOwedArchived(p => ({ ...p, [cut]: false })))
  // Pagar un corte anota solo el gasto por lo tuyo (editable como cualquier movimiento); reabrirlo lo quita.
  const togglePaid = cut => {
    const wasPaid = !!cardPaid[cut]
    const prev = tx.filter(t => t.cut === cut)
    const own = wasPaid ? 0 : cardOverview(card, cardTx, cardPaid).cycles[cut]?.own || 0
    setCardPaid(p => ({ ...p, [cut]: !wasPaid }))
    setTx(p => setCutPayment(p, cut, own, { account: lastAccount(accounts) || undefined }))
    say(wasPaid ? (prev.length ? 'Ciclo reabierto · quité el gasto del pago' : 'Ciclo reabierto') : own ? `Ciclo pagado · anoté un gasto de ${fmt(own)}` : 'Ciclo marcado como pagado',
      () => { setCardPaid(p => ({ ...p, [cut]: wasPaid })); setTx(p => [...p.filter(t => t.cut !== cut), ...prev]) })
  }

  // ─── deudas propias ──────────────────────────────────────────────────────────
  // Al editar se escribe cuánto debes hoy: si el banco cobró intereses, la deuda se pone al día sin hacer cuentas.
  const saveDebt = ({ id, name, left, quota, day, inflow, account }) => {
    if (id) {
      const paid = debtStatus(debts.find(d => d.id === id), tx).paid
      setDebts(p => p.map(d => (d.id === id ? { ...d, name, amount: left + paid, quota, day } : d)))
      say(`«${name}» actualizada`)
    } else {
      const nid = 'd' + Date.now()
      setDebts(p => [...p, { id: nid, name, amount: left, quota, day, date: today() }])
      if (inflow) setTx(p => [...p, { id: Date.now().toString(), type: 'income', amount: left, category: 'deuda', note: name, date: today(), account: account || undefined, debt: nid }])
      say(inflow ? `Deuda anotada · ${fmt(left)} entran a tu saldo sin contar como ingreso` : 'Deuda anotada')
    }
    setDebtSheet(null)
  }
  const payDebt = ({ debt, amount, date, account }) => {
    const id = Date.now().toString()
    const left = debtStatus(debt, tx).left - amount
    setTx(p => [...p, { id, type: 'expense', amount, category: 'deuda', note: debt.name, date, account: account || undefined, debt: debt.id }])
    setDebtSheet(null)
    if (left <= 0) setFresh(debt.id)
    say(left <= 0 ? `Terminaste de pagar «${debt.name}»` : `Abono guardado · te faltan ${fmt(left)}`, () => setTx(p => p.filter(t => t.id !== id)))
  }
  const deleteDebt = id => {
    const gone = debts.find(d => d.id === id)
    const n = tx.filter(t => t.debt === id).length
    setDebts(p => p.filter(d => d.id !== id))
    setDebtSheet(null)
    say(n ? `«${gone.name}» eliminada · ${n === 1 ? 'su abono sigue' : `sus ${n} movimientos siguen`} en Movimientos` : `«${gone.name}» eliminada`, () => setDebts(p => [...p, gone]))
  }

  // ─── metas de ahorro ─────────────────────────────────────────────────────────
  const saveGoal = ({ id, name, target, by, saved }) => {
    if (id) setGoals(p => p.map(g => (g.id === id ? { ...g, name, target, by, saved } : g)))
    else setGoals(p => [...p, { id: 'g' + Date.now(), name, target, by, saved, date: today() }])
    setGoalSheet(null)
    say(id ? `Meta «${name}» actualizada` : `Meta «${name}» creada`)
  }
  const moveGoal = (goal, delta) => {
    const saved = Math.max(0, goal.saved + delta)
    const done = !!goal.target && saved >= goal.target && goal.saved < goal.target
    setGoals(p => p.map(g => (g.id === goal.id ? { ...g, saved } : g)))
    setGoalSheet(null)
    if (done) setFresh(goal.id)
    say(done ? `Lista: juntaste ${fmt(goal.target)} para «${goal.name}»` : delta > 0 ? `Apartaste ${fmt(delta)} para «${goal.name}»` : `Sacaste ${fmt(-delta)} de «${goal.name}»`,
      () => setGoals(p => p.map(g => (g.id === goal.id ? { ...g, saved: goal.saved } : g))))
  }
  const deleteGoal = id => {
    const gone = goals.find(g => g.id === id)
    setGoals(p => p.filter(g => g.id !== id))
    setGoalSheet(null)
    say(`«${gone.name}» eliminada · la plata sigue en tus cuentas`, () => setGoals(p => [...p, gone]))
  }

  // El botón "+" entiende la pantalla en la que estás.
  // Siempre hay botón «+» (si desapareciera, la barra lateral saltaría). En Ajustes registra un movimiento.
  const addAction = {
    tarjeta:     card ? { label: 'Registrar compra', run: () => setCardTxSheet({ id: null }) } : { label: 'Configurar tarjeta', run: () => setCardSheet(true) },
    presupuesto: { label: 'Nuevo presupuesto', run: () => setBudgetSheet({ budget: null }) },
    metas:       metasView === 'deudas' ? { label: 'Nueva deuda', run: () => setDebtSheet({ mode: 'new' }) } : { label: 'Nueva meta', run: () => setGoalSheet({ mode: 'new' }) },
  }[tab] || { label: 'Registrar movimiento', run: () => setTxSheet({ id: null }) }

  const editingTx = txSheet?.id ? tx.find(t => t.id === txSheet.id) : null
  const editingTransfer = txSheet?.transferId ? transfers.find(t => t.id === txSheet.transferId) : null
  const editingCardTx = cardTxSheet?.id ? cardTx.find(t => t.id === cardTxSheet.id) : null
  const editingGoal = goalSheet?.id ? goals.find(g => g.id === goalSheet.id) : null
  const editingDebt = debtSheet?.id ? debts.find(d => d.id === debtSheet.id) : null

  // La sección solo depende de los datos: abrir o cerrar una hoja, o que aparezca un aviso, no la vuelve a dibujar
  // (en un celular de gama baja eso eran ~190 ms de bloqueo antes de que la hoja empezara a subir).
  // Las funciones que reciben las secciones solo leen estados que ya están en esta lista.
  // Si una sección empieza a recibir otro estado, agrégalo aquí.
  const page = useMemo(() => (
    <main className="main">
      <div key={tab}>
        {tab === 'resumen' && <Resumen tx={tx} accounts={accounts} balances={balances} getCat={getCat} month={month} setMonth={setMonth} card={card} cardTx={cardTx} cardPaid={cardPaid}
          people={people} onToggleOwed={toggleOwed} onSettleAllOwed={settleAllOwed} onEditOwed={editOwed} goals={goals} debts={debts}
          goTo={goTo} onSetupCard={() => setCardSheet(true)} onEdit={id => setTxSheet({ id })} onDelete={deleteTx} onAdd={() => setTxSheet({ id: null })} />}
        {tab === 'movimientos' && <Movimientos tx={tx} transfers={transfers} cardTx={cardTx} accounts={accounts} balances={balances} cats={cats} getCat={getCat} filters={filters} setFilters={setFilters}
          onEditTransfer={id => setTxSheet({ transferId: id })} onNewAccount={() => setAccSheet({ account: null })}
          people={people} card={card} onSettleAllOwed={settleAllOwed} onEditOwed={editOwed}
          onEdit={id => setTxSheet({ id })} onDelete={deleteTx} onSettle={toggleOwed} onAdd={() => setTxSheet({ id: null })} />}
        {tab === 'tarjeta' && <Tarjeta tx={tx} onEditPayment={id => setTxSheet({ id })} card={card} cardTx={cardTx} cardPaid={cardPaid} owedArchived={owedArchived} onArchiveCut={archiveCut} onAutoArchived={autoArchived} getCat={getCat}
          onSetup={() => setCardSheet(true)} onAdd={() => setCardTxSheet({ id: null })} onEdit={id => setCardTxSheet({ id })} onDelete={deleteCardTx}
          onToggleSettled={toggleSettled} onSettlePerson={settlePerson} onTogglePaid={togglePaid} />}
        {tab === 'presupuesto' && <Presupuesto tx={tx} budgets={budgets} getCat={getCat} month={month} setMonth={setMonth}
          onNew={() => setBudgetSheet({ budget: null })} onEdit={b => setBudgetSheet({ budget: b })} />}
        {tab === 'metas' && <Metas tx={tx} debts={debts} goals={goals} balance={balance} view={metasView} setView={setMetasView} fresh={fresh}
          onNewGoal={() => setGoalSheet({ mode: 'new' })} onGoal={g => setGoalSheet({ mode: 'move', id: g.id })}
          onNewDebt={() => setDebtSheet({ mode: 'new' })} onDebt={d => setDebtSheet({ mode: 'pay', id: d.id })} />}
        {tab === 'ajustes' && <Ajustes user={user} onSignOut={onSignOut} cats={cats} tx={tx}
          accounts={accounts} balances={balances} onNewAccount={() => setAccSheet({ account: null })} onEditAccount={a => setAccSheet({ account: a })} onNew={type => setCatSheet({ type })} onEdit={(type, cat) => setCatSheet({ type, cat })} />}
      </div>
    </main>
  ), [tab, tx, transfers, accounts, balances, cats, getCat, budgets, month, filters, card, cardTx, cardPaid, owedArchived, people, user, onSignOut, debts, goals, metasView, fresh, balance]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="app">
      {/* Header móvil: marca a la izquierda, tu cuenta (ajustes) a la derecha */}
      <header className="topbar">
        <Brand size={36} share={brandShare} />
        <div className="topbar-name"><b>Mis Finanzas</b><small>Dinero y tarjeta</small></div>
        <button className="me-btn" onClick={() => setTab(tab === 'ajustes' ? 'resumen' : 'ajustes')} aria-label="Tu cuenta y ajustes" aria-pressed={tab === 'ajustes'}>
          <Avatar user={user} size={36} />
        </button>
      </header>
      <Nav active={tab} onChange={setTab} onAdd={addAction.run} addLabel={addAction.label} balance={balance} brandShare={brandShare} />

      {page}

      <TxSheet open={!!txSheet} onClose={() => setTxSheet(null)} tx={editingTx} transfer={editingTransfer} cats={cats} accounts={accounts} people={people}
        onSave={saveTx} onDelete={deleteTx} onSaveTransfer={saveTransfer} onDeleteTransfer={deleteTransfer} />
      <AccountSheet open={!!accSheet} onClose={() => setAccSheet(null)} account={accSheet?.account} unassigned={unassigned} onSave={saveAccount} onDelete={deleteAccount} />
      <BudgetSheet open={!!budgetSheet} onClose={() => setBudgetSheet(null)} budget={budgetSheet?.budget} cats={cats} onSave={saveBudget} onDelete={deleteBudget} />
      <CatSheet open={!!catSheet} onClose={() => setCatSheet(null)} initialType={catSheet?.type} cat={catSheet?.cat} onSave={saveCat} onDelete={deleteCat} />
      <CardSetupSheet open={cardSheet} onClose={() => setCardSheet(false)} card={card} onSave={saveCard} />
      <GoalSheet open={!!goalSheet} onClose={() => setGoalSheet(null)} mode={goalSheet?.mode} goal={editingGoal} onMode={mode => setGoalSheet(s => ({ ...s, mode }))}
        onSave={saveGoal} onMove={moveGoal} onDelete={deleteGoal} />
      <DebtSheet open={!!debtSheet} onClose={() => setDebtSheet(null)} mode={debtSheet?.mode} debt={editingDebt} tx={tx} accounts={accounts} onMode={mode => setDebtSheet(s => ({ ...s, mode }))}
        onSave={saveDebt} onPay={payDebt} onDelete={deleteDebt} />
      {card && <CardTxSheet open={!!cardTxSheet} onClose={() => setCardTxSheet(null)} tx={editingCardTx} card={card} cats={cats} people={people} onSave={saveCardTx} onDelete={deleteCardTx} />}

      <div className="toasts" aria-live="polite">
        {toast && (
          <div className="toast" key={toast.n}>
            <span>{toast.msg}</span>
            {toast.undo && <button onClick={() => { toast.undo(); setToast(null) }}><Undo2 aria-hidden="true" />Deshacer</button>}
          </div>
        )}
      </div>
    </div>
  )
}
