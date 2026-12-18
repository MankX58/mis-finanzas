// Chequeo de la lógica de ciclos de tarjeta. Ejecutar: node scripts/check-finance.mjs
import assert from 'node:assert/strict'
import { cycleOf, payDateOf, cycleStart, shiftCycle, cycleStatus, cardOverview, peopleSummary, peopleByCycle, setPersonCycleSettled, groupCycles, owedState } from '../src/finance.js'

// una compra cae en el primer corte >= su fecha
assert.equal(cycleOf('2026-11-15', 15), '2026-11-15')           // el día del corte aún cuenta
assert.equal(cycleOf('2026-11-16', 15), '2026-12-15')
assert.equal(cycleOf('2026-12-20', 15), '2027-01-15')           // cambio de año
// día 31 se ajusta al último día de cada mes
assert.equal(cycleOf('2026-02-10', 31), '2026-02-28')
assert.equal(cycleOf('2026-03-01', 31), '2026-03-31')
assert.equal(shiftCycle('2026-02-28', 1, 31), '2026-03-31')
// inicio de ciclo = día siguiente al corte anterior
assert.equal(cycleStart('2026-11-15', 15), '2026-10-16')
assert.equal(cycleStart('2026-03-31', 31), '2026-03-01')
// pago: primer día `payDay` posterior al corte (puede caer en el mes siguiente)
assert.equal(payDateOf('2026-11-15', 30), '2026-11-30')
assert.equal(payDateOf('2026-11-25', 10), '2026-12-10')
assert.equal(payDateOf('2026-12-25', 10), '2027-01-10')
// corte 22 y pago 14: lo comprado hasta el 22 nov se paga el 14 dic (el pago cae en el mes siguiente)
assert.equal(cycleOf('2026-11-21', 22), '2026-11-22')
assert.equal(cycleOf('2026-11-23', 22), '2026-12-22')
assert.equal(cycleStart('2026-11-22', 22), '2026-10-23')
assert.equal(payDateOf('2026-11-22', 14), '2026-12-14')
assert.equal(payDateOf('2026-12-22', 14), '2027-01-14')
assert.equal(cycleStatus('2026-11-22', '2026-12-14', false, '2026-12-09'), 'due')
assert.equal(cycleStatus('2026-11-22', '2026-12-14', false, '2026-12-15'), 'late')
// lo que te deben: se archiva solo si ya pasó la fecha de pago y no queda nada pendiente
assert.equal(owedState('2026-11-15', '2026-11-30', 5000, '2026-11-15'), 'open')
assert.equal(owedState('2026-11-15', '2026-11-30', 5000, '2026-11-30'), 'due')
assert.equal(owedState('2026-11-15', '2026-11-30', 5000, '2026-12-01'), 'late')
assert.equal(owedState('2026-11-15', '2026-11-30', 0, '2026-12-01'), 'done')
assert.equal(owedState('2026-11-22', '2026-12-14', 0, '2026-12-09'), 'done')   // ya cerró y te pagaron: se archiva sin esperar el 14
assert.equal(owedState('2026-11-22', '2026-12-14', 0, '2026-11-22'), 'open')   // el día del corte aún está en curso
// estados
assert.equal(cycleStatus('2026-11-15', '2026-11-30', false, '2026-11-10'), 'open')
assert.equal(cycleStatus('2026-11-15', '2026-11-30', false, '2026-11-20'), 'due')
assert.equal(cycleStatus('2026-11-15', '2026-11-30', false, '2026-12-01'), 'late')
assert.equal(cycleStatus('2026-11-15', '2026-11-30', true, '2026-12-01'), 'paid')

// lo ajeno no entra en la deuda propia; las personas se agrupan sin importar mayúsculas
const card = { cutDay: 15, payDay: 30 }
const tx = [
  { id: '1', amount: 100, date: '2026-11-05', who: '' },
  { id: '2', amount: 40, date: '2026-11-06', who: 'Mamá' },
  { id: '3', amount: 60, date: '2026-11-07', who: 'mamá', settled: true },
  { id: '4', amount: 10, date: '2026-10-01', who: '' },
]
const c = groupCycles(tx, 15)['2026-11-15']
assert.deepEqual([c.own, c.ext], [100, 100])
const co = cardOverview(card, tx, { '2026-10-15': true }, '2026-11-10')
assert.equal(co.debt, 100)                                       // el ciclo de octubre está pagado
const p = peopleSummary(tx)
assert.equal(p.length, 1)
assert.deepEqual([p[0].pending, p[0].settled], [40, 60])
const owedCycles = peopleByCycle([
  { id: '5', who: 'Esteban', date: '2026-11-05', amount: 500000, settled: false },
  { id: '6', who: 'Esteban', date: '2026-11-20', amount: 1500000, settled: false },
  { id: '7', who: 'Ana', date: '2026-10-10', amount: 100000, settled: true },
], 15)
assert.deepEqual(owedCycles.map(c => [c.cut, c.pending, c.settled, c.people.map(person => [person.name, person.pending, person.settled])]), [
  ['2026-12-15', 1500000, 0, [['Esteban', 1500000, 0]]],
  ['2026-11-15', 500000, 0, [['Esteban', 500000, 0]]],
  ['2026-10-15', 0, 100000, [['Ana', 0, 100000]]],
])
const settledCycle = setPersonCycleSettled([
  { who: 'Esteban', date: '2026-11-05', amount: 500000, settled: false },
  { who: 'Esteban', date: '2026-11-20', amount: 1500000, settled: false },
  { who: 'Ana', date: '2026-11-05', amount: 200000, settled: false },
], 'esteban', true, 15, '2026-11-15')
assert.deepEqual(settledCycle.map(t => t.settled), [true, false, false])
console.log('finance ✓')

// ─── cuentas: saldo inicial + movimientos ± transferencias; lo sin cuenta va aparte
{
  const { accountBalances } = await import('../src/finance.js')
  const accounts = [{ id: 'cash', initial: 50 }, { id: 'bank', initial: 1000 }]
  const tx = [
    { type: 'income', amount: 500, account: 'bank' },
    { type: 'expense', amount: 30, account: 'cash' },
    { type: 'expense', amount: 20 },                     // sin cuenta
    { type: 'expense', amount: 5, account: 'borrada' },  // cuenta que ya no existe → sin cuenta
  ]
  const transfers = [{ from: 'bank', to: 'cash', amount: 100 }]
  const b = accountBalances(accounts, tx, transfers)
  assert.equal(b.cash, 50 - 30 + 100)
  assert.equal(b.bank, 1000 + 500 - 100)
  assert.equal(b[''], -25)
  // las transferencias no cambian el total
  assert.equal(b.cash + b.bank + b[''], 50 + 1000 + 500 - 30 - 20 - 5)
  assert.deepEqual(accountBalances([], [], []), { '': 0 })
}
console.log('check-finance: cuentas ok')

// ─── vista global: '' suma todos los meses, así un gasto de otro mes sale de la misma bolsa
{
  const { monthTotals } = await import('../src/finance.js')
  const tx = [
    { type: 'income', amount: 1000, date: '2026-11-01' },
    { type: 'expense', amount: 300, date: '2026-12-02' },
  ]
  assert.equal(monthTotals(tx, '2026-12').bal, -300)  // mes a mes: diciembre queda en negativo
  assert.equal(monthTotals(tx, '').bal, 700)           // global: aún te quedan 700
}
console.log('check-finance: global ok')

// ─── la API solo guarda documentos con la forma de la app
{
  process.env.NEON_AUTH_BASE_URL ||= 'https://example.invalid'
  const { validState } = await import('../api/state.js')
  const { DEFAULT_CATS } = await import('../src/finance.js')
  const ok = { tx: [{ id: '1', type: 'expense', amount: 5, date: '2026-11-02', who: 'Ana', settled: true }], budgets: [{ category: 'comida', amount: 9 }],
    cats: DEFAULT_CATS, card: { cutDay: 22, payDay: 14 }, cardTx: [], cardPaid: { '2026-11-22': true }, owedArchived: { '2026-10-22': false }, accounts: [], transfers: [] }
  assert.equal(validState(ok), true)
  assert.equal(validState({ tx: [{ id: 'v', amount: null, date: '' }] }), true)   // datos viejos: no se bloquean
  // Planes: deudas propias y metas de ahorro
  assert.equal(validState({ ...ok, debts: [{ id: 'd1', name: 'Moto', amount: 4e6, quota: 35e4, day: 12, date: '2026-11-02' }],
    goals: [{ id: 'g1', name: 'SOAT', saved: 22e4, target: 65e4, by: '2027-02-28', date: '2026-11-02' }, { id: 'g2', name: 'Colchón', saved: 8e4, date: '2026-11-02' }] }), true)
  for (const bad of [null, [], {}, { tx: {} }, { ...ok, extra: 1 }, { tx: [{ amount: '5' }] }, { tx: [{ date: '2/11/2026' }] }, { tx: ['x'] },
    { ...ok, card: [] }, { ...ok, cardPaid: [] }, { ...ok, owedArchived: { a: {} } }, { ...ok, cats: { expense: {} } },
    { ...ok, debts: {} }, { ...ok, debts: [{ amount: '9' }] }, { ...ok, goals: ['x'] }, { ...ok, goals: [{ date: '28/02/2027' }] }])
    assert.equal(validState(bad), false, JSON.stringify(bad)?.slice(0, 60))
  console.log('check-finance: validación de la API ok')
}

// ─── gastos pagados por otra persona: salen de tu saldo, no son gasto tuyo y vuelven el día que te pagan
{
  const { monthTotals, accountBalances, dailyExpenses, peopleSummary } = await import('../src/finance.js')
  const tx = [
    { id: '1', type: 'income', amount: 1000, date: '2026-11-01', account: 'bank' },
    { id: '2', type: 'expense', amount: 100, date: '2026-11-02', category: 'comida', account: 'bank' },
    { id: '3', type: 'expense', amount: 300, date: '2026-11-03', category: 'comida', who: 'Mamá', account: 'bank' },
    { id: '4', type: 'expense', amount: 50, date: '2026-11-04', category: 'ocio', who: 'Ana', settled: true, settledOn: '2026-12-01', account: 'bank' },
  ]
  const nov = monthTotals(tx, '2026-11')
  assert.deepEqual([nov.exp, nov.lent, nov.back, nov.bal, nov.byCat.comida, nov.byCat.ocio], [100, 350, 0, 550, 100, undefined])
  const dic = monthTotals(tx, '2026-12')
  assert.deepEqual([dic.back, dic.bal], [50, 50])                 // lo de Ana vuelve en diciembre, cuando pagó
  assert.equal(monthTotals(tx, '').bal, 1000 - 100 - 300)        // global: solo falta lo de Mamá
  assert.equal(accountBalances([{ id: 'bank', initial: 0 }], tx).bank, 600)   // misma cuenta, mismo número
  assert.equal(dailyExpenses(tx, '2026-11')[2], 0)               // el préstamo no cuenta en tu ritmo de gasto
  const ppl = peopleSummary([...tx, { id: '5', amount: 70, date: '2026-11-05', who: 'mamá' }])   // tarjeta + efectivo, misma persona
  assert.deepEqual(ppl.map(p => [p.name, p.pending, p.settled]), [['Mamá', 370, 0], ['Ana', 0, 50]])
}
console.log('check-finance: me deben ok')

// ─── deudas propias, metas y exportar ────────────────────────────────────────
{
  const { monthTotals, accountBalances, dailyExpenses, debtStatus, goalPlan, exportRows } = await import('../src/finance.js')
  const tx = [
    { id: '1', type: 'income', amount: 1000, date: '2026-11-01', category: 'salary', account: 'bank' },
    { id: '2', type: 'income', amount: 500, date: '2026-11-02', category: 'deuda', debt: 'd1', account: 'bank' },   // te prestaron
    { id: '3', type: 'expense', amount: 200, date: '2026-11-05', category: 'deuda', debt: 'd1', account: 'bank' },  // abono
    { id: '4', type: 'expense', amount: 100, date: '2026-11-06', category: 'comida', account: 'bank' },
    { id: '5', type: 'expense', amount: 40, date: '2026-11-07', category: 'ocio', who: 'Ana', settled: true, settledOn: '2026-11-20', account: 'bank' },
  ]
  const nov = monthTotals(tx, '2026-11')
  assert.deepEqual([nov.inc, nov.exp, nov.borrowed, nov.repaid, nov.bal], [1000, 100, 500, 200, 1200])   // ni ingreso ni gasto
  assert.equal(nov.byCat.deuda, undefined)
  assert.equal(dailyExpenses(tx, '2026-11')[4], 0)                // el abono no cuenta en el ritmo de gasto
  assert.equal(accountBalances([{ id: 'bank', initial: 0 }], tx).bank, 1200)   // pero sí mueve la cuenta
  // la columna Monto del archivo suma lo mismo que el balance del mes
  const rows = exportRows(tx, '2026-11-01', '2026-11-30', t => t.category, a => a || '')
  assert.equal(rows.reduce((a, r) => a + r[6], 0), nov.bal)
  assert.deepEqual(rows.map(r => r[1]), ['Ingreso', 'Préstamo recibido', 'Abono a deuda', 'Gasto', 'Pagaste por otra persona', 'Te devolvieron'])
  assert.equal(exportRows(tx, '2026-11-06', '2026-11-06', t => '', a => '').length, 1)   // fechas incluidas

  // deuda: lo que falta, próxima cuota y cuotas que quedan
  const d = { id: 'd1', name: 'Moto', amount: 1000, quota: 200, day: 15, date: '2026-10-01' }
  let s = debtStatus(d, tx, '2026-11-08')
  assert.deepEqual([s.paid, s.left, s.quotas, s.end], [200, 800, 4, '2027-03'])   // dic, ene, feb y mar
  assert.deepEqual([s.due, s.state], ['2026-12-15', 'ok'])        // abonó el 5 nov: noviembre ya está cubierto
  s = debtStatus(d, tx, '2026-12-12')
  assert.deepEqual([s.due, s.state], ['2026-12-15', 'soon'])
  s = debtStatus(d, tx, '2026-12-16')
  assert.deepEqual([s.due, s.state], ['2026-12-15', 'late'])
  assert.equal(debtStatus({ ...d, date: '2026-12-20' }, [], '2026-12-21').due, '2027-01-15')   // anotada después del día de pago
  assert.equal(debtStatus({ ...d, amount: 200 }, tx).state, 'done')
  assert.equal(debtStatus({ ...d, day: 31 }, [], '2027-02-10').due, '2027-02-28')             // día 31 en febrero

  // meta: cuánto al mes para llegar a tiempo y dónde deberías ir
  const g = { id: 'g1', name: 'Viaje', saved: 300000, target: 1201000, by: '2027-03-31', date: '2026-12-01' }
  let p = goalPlan(g, '2026-12-09')
  assert.deepEqual([p.left, p.done, p.perMonth, p.late], [901000, false, 226000, false])   // dic, ene, feb y mar; redondeado a miles hacia arriba
  assert.ok(p.expected > 0.05 && p.expected < 0.1)
  assert.equal(goalPlan({ ...g, saved: 1201000 }).done, true)
  assert.equal(goalPlan(g, '2027-04-02').late, true)
  assert.deepEqual(goalPlan({ id: 'g2', name: 'Colchón', saved: 50, date: '2026-12-01' }), { left: null, done: false, perMonth: null, expected: null, late: false })
}
console.log('check-finance: deudas, metas y exportar ok')

// ─── pagar un corte anota el gasto: baja el saldo lo mismo que baja la deuda, y no se duplica
{
  const { monthTotals, setCutPayment } = await import('../src/finance.js')
  const card = { cutDay: 15, payDay: 30 }, cut = '2026-11-15'
  const buys = [{ id: '1', amount: 100, date: '2026-11-05' }, { id: '2', amount: 40, date: '2026-11-06', who: 'Ana' }]
  const base = [{ id: 'i', type: 'income', amount: 1000, date: '2026-11-01' }]
  const own = cardOverview(card, buys, {}, '2026-11-20').cycles[cut].own
  const paid = setCutPayment(base, cut, own)
  assert.deepEqual([own, paid.length, paid[1].amount, paid[1].cut], [100, 2, 100, cut])   // lo de Ana no entra
  const net = (tx, p) => monthTotals(tx, '').bal - cardOverview(card, buys, p, '2026-11-20').debt
  assert.equal(net(base, {}), net(paid, { [cut]: true }))
  assert.equal(setCutPayment(paid, cut, own).length, 2)           // marcarlo otra vez no lo duplica
  assert.deepEqual(setCutPayment(paid, cut, 0), base)             // reabrir lo quita
}
console.log('check-finance: pago de cortes ok')

// ─── «Te deben»: gastos y tarjeta por separado suman el total de cada persona
{
  const { owedBy } = await import('../src/finance.js')
  const all = peopleSummary([
    { id: '1', src: 'card', who: 'Ana', amount: 70, date: '2026-11-05' },
    { id: '2', src: 'tx', who: 'ana', amount: 30, date: '2026-11-06' },
    { id: '3', src: 'tx', who: 'Ana', amount: 5, date: '2026-11-07', settled: true },
    { id: '4', src: 'tx', who: 'Luis', amount: 40, date: '2026-11-08' },
  ])
  const t = owedBy(all, 'tx'), k = owedBy(all, 'card')
  assert.deepEqual(t.map(p => [p.name, p.pending, p.settled]), [['Luis', 40, 0], ['Ana', 30, 5]])
  assert.deepEqual(k.map(p => [p.name, p.pending]), [['Ana', 70]])   // Luis no debe nada en la tarjeta: no sale
  for (const p of all) assert.equal(p.pending, [...t, ...k].filter(x => x.key === p.key).reduce((a, x) => a + x.pending, 0))
}
console.log('check-finance: te deben por separado ok')

// ─── gráficas de la tarjeta: ritmo del corte y día promedio (solo lo tuyo)
{
  const { cyclePace, cardWeek } = await import('../src/finance.js')
  const buys = [
    { amount: 100, date: '2026-10-16' }, { amount: 50, date: '2026-10-20' },      // corte 15 nov: días 1 y 5
    { amount: 30, date: '2026-11-16' }, { amount: 60, date: '2026-11-18' }, { amount: 999, date: '2026-11-18', who: 'Ana' },   // corte 15 dic
  ]
  const cy = groupCycles(buys, 15)
  let p = cyclePace(cy, '2026-12-15', 15, '2026-11-18')
  assert.deepEqual([p.cur, p.days, p.prev.length, p.mine, p.theirs, p.proj], [[30, 30, 90], 30, 30, 90, 100, 900])   // 90 en 3 de 30 días
  p = cyclePace(cy, '2026-11-15', 15, '2026-11-18')                // ya cerró: completo y sin proyección
  assert.deepEqual([p.cur.length, p.mine, p.proj], [31, 150, null])
  assert.equal(cyclePace(cy, '2027-01-15', 15, '2026-11-18').cur.length, 0)   // aún no empieza
  // 20 oct es martes, 16 oct viernes, 16 nov lunes y 18 nov miércoles
  const w = cardWeek(buys, 15, '2026-11-18')
  assert.deepEqual(w.map(v => Math.round(v)), [6, 10, 12, 0, 20, 0, 0])       // 5 de cada día; lo de Ana no entra
  assert.deepEqual(cardWeek([], 15), [0, 0, 0, 0, 0, 0, 0])
}
console.log('check-finance: gráficas de la tarjeta ok')

// ─── exportar la tarjeta: cada compra con su corte, y el resumen cuadra con las filas
{
  const { cardExport } = await import('../src/finance.js')
  const d = cardExport([
    { amount: 100, date: '2026-11-16', category: 'comida' }, { amount: 40, date: '2026-11-15', category: 'ocio', who: 'Ana', settled: true },
    { amount: 60, date: '2026-11-20', category: 'ropa', who: 'ana' }, { amount: 9, date: '2026-12-01', category: 'ropa' },
  ], '2026-11-15', '2026-11-30', 15, t => t.category)
  assert.deepEqual(d.rows.map(r => r[1]), ['2026-11-15', '2026-12-15', '2026-12-15'])
  assert.deepEqual([d.own, d.ext, d.total, d.back, d.owed], [100, 100, 200, 40, 60])
  assert.equal(d.rows.reduce((a, r) => a + r[6], 0), d.total)
  assert.deepEqual([d.cats, d.people], [[['comida', 100]], [['Ana', 100]]])
}
console.log('check-finance: exportar la tarjeta ok')

// ─── libre al día: día de pago, cuotas antes del ingreso, tarjeta y metas
{
  const { guessPayday, nextPayday, freeToSpend, totalOf, accountBalances, fmt, setHidden, MASK } = await import('../src/finance.js')
  const t = '2026-12-16'
  const sal = (date, amount = 2000000) => ({ type: 'income', amount, date, category: 'salary' })
  const tx = [sal('2026-10-30'), sal('2026-11-30'), { type: 'income', amount: 90000, date: '2026-12-05', category: 'extra' }, { type: 'expense', amount: 500000, date: '2026-12-02', category: 'comida' }]
  assert.equal(guessPayday(tx, t), 30)                                   // se repite en dos meses
  assert.equal(guessPayday([sal('2026-12-01')], t), null)                // una sola vez no es patrón
  assert.deepEqual(nextPayday(tx, {}, t), { date: '2026-12-30', source: 'auto', day: 30 })
  assert.equal(nextPayday([], {}, t).date, '2026-12-31')                 // sin patrón: fin de mes
  assert.equal(nextPayday([], {}, t).source, 'month')
  assert.equal(nextPayday([], { mode: 'day', day: 5 }, t).date, '2027-01-05')
  assert.equal(nextPayday([], { mode: 'quincena' }, '2026-12-15').date, '2026-12-31')   // el mismo día de pago ya no cuenta
  assert.equal(nextPayday([], { mode: 'quincena' }, '2027-02-20').date, '2027-02-28')
  // saldo inicial de las cuentas sí cuenta en lo que tienes
  const bal = accountBalances([{ id: 'a', initial: 600000 }], tx, [])
  assert.equal(totalOf(bal), 600000 + 4090000 - 500000)
  const card = { cutDay: 22, payDay: 14 }
  const cardTx = [{ id: '1', amount: 100000, date: '2026-12-10' }, { id: '2', amount: 70000, date: '2026-12-11', who: 'Ana' }]   // lo de Ana no resta
  const debts = [{ id: 'd1', amount: 900000, quota: 150000, day: 20, date: '2026-01-01' }, { id: 'd2', amount: 300000, quota: 50000, day: 5, date: '2026-01-01' }]
  const goals = [{ id: 'g', saved: 200000 }]
  const f = freeToSpend({ total: 3000000, tx, card, cardTx, cardPaid: {}, debts, goals }, t)
  assert.deepEqual([f.cardOwn, f.quotas, f.saved, f.free, f.days], [100000, 200000, 200000, 2500000, 14])   // la cuota del 20 y la atrasada del 5 dic
  assert.equal(f.perDay, Math.floor(2500000 / 14))
  assert.ok(f.perDay * f.days <= f.free, 'lo de cada día, sumado, no se pasa de lo libre')
  const later = freeToSpend({ total: 0, tx: [], debts: [{ id: 'd', amount: 900000, quota: 150000, day: 10, date: '2026-12-12' }], pay: { mode: 'day', day: 2 } }, t)
  assert.equal(later.quotas, 0)                                          // vence el 10 ene, después del pago del 2 ene
  // modo discreto: ninguna cifra sale en claro
  setHidden(true); assert.equal(fmt(1234), MASK); setHidden(false); assert.equal(fmt(1234), '$1.234')
}
console.log('check-finance: libre al día ok')
