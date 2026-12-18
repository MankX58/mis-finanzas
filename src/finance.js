// ─── CONSTANTES ──────────────────────────────────────────────────────────────
// Sin violetas: el violeta es solo para la plata de otras personas.
export const SWATCHES = ['#f28b82','#ffb74d','#fdd663','#81c995','#4dd0e1','#82b4f5','#f48fb1','#a5d6a7','#80cbc4','#90caf9','#ff8a65','#fff176','#b0bec5']

export const DEFAULT_CATS = {
  income:  [
    {id:'salary',   name:'Salario',    color:'#81c995'},
    {id:'freelance',name:'Freelance',  color:'#82b4f5'},
    {id:'extra',    name:'Extra',      color:'#fdd663'},
  ],
  expense: [
    {id:'comida',     name:'Comida',     color:'#f28b82'},
    {id:'transporte', name:'Transporte', color:'#ffb74d'},
    {id:'ocio',       name:'Ocio',       color:'#a5d6a7'},
    {id:'salud',      name:'Salud',      color:'#4dd0e1'},
    {id:'educacion',  name:'Educación',  color:'#82b4f5'},
    {id:'hogar',      name:'Hogar',      color:'#f48fb1'},
    {id:'ropa',       name:'Ropa',       color:'#fdd663'},
    {id:'otros',      name:'Otros',      color:'#8888a0'},
  ]
}

// Colores disponibles para la tarjeta (la primera es el latón de la app).
export const CARD_COLORS = ['#e8b04b','#5598e7','#3fb88a','#e66767','#d55181','#9aa3b2']

// Personas: siempre en la gama violeta (la plata de otros). Se distinguen por la inicial; el tono sale del nombre,
// así una persona no cambia de color cuando cambia el orden de la lista.
export const PEOPLE_COLORS = ['#9085e9','#a99ef0','#b9b0f4','#8a7de6','#c4bcf6','#9d92ec']
const personColor = key => { let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PEOPLE_COLORS[h % PEOPLE_COLORS.length] }

/** Categorías de antes con Ocio en violeta: pasan al verde claro (el violeta quedó para la plata de otros). */
export const fixCats = cats => cats?.expense?.some(c => c.id === 'ocio' && c.color?.toLowerCase() === '#c58af9')
  ? { ...cats, expense: cats.expense.map(c => (c.id === 'ocio' && c.color.toLowerCase() === '#c58af9' ? { ...c, color: '#a5d6a7' } : c)) }
  : cats

/** Id numérico y creciente (las listas se ordenan por id), sin choques si se crean dos en el mismo milisegundo. */
export const uid = () => String(Date.now() * 1000 + Math.floor(Math.random() * 1000))

// ─── FORMATO ─────────────────────────────────────────────────────────────────
// Modo discreto: todas las cifras de la app pasan por aquí, así que ocultarlas aquí las oculta en todas partes.
let hidden = false
export const setHidden = v => { hidden = !!v }
export const isHidden = () => hidden
export const MASK = '$ •••••'
export const fmt = n => hidden ? MASK : '$' + Math.abs(n).toLocaleString('es-CO', {maximumFractionDigits:0})
export const fmtSigned = n => (n < 0 && !hidden ? '−' : '') + fmt(n)

export const fmtShort = n => {
  if (hidden) return '•••'
  const a = Math.abs(n)
  if (a >= 1e6) return '$' + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',') + ' M'
  if (a >= 1e3) return '$' + Math.round(a / 1e3) + ' mil'
  return '$' + Math.round(a)
}
export const hexAlpha = (hex, a) => {
  const r = parseInt(hex.slice(1,3), 16)
  const g = parseInt(hex.slice(3,5), 16)
  const b = parseInt(hex.slice(5,7), 16)
  return `rgba(${r},${g},${b},${a})`
}

// ─── FECHAS (siempre en hora local; toISOString() desplazaba el día tras las 7 pm en Colombia) ──
export const pad = n => String(n).padStart(2, '0')
export const localISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => localISO()
export const thisMonth = () => today().slice(0, 7)

const parse = iso => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d } }
export const daysInMonth = (y, m) => new Date(y, m, 0).getDate()
export const addDays = (iso, n) => { const { y, m, d } = parse(iso); return localISO(new Date(y, m - 1, d + n)) }
export const diffDays = (a, b) => {
  const A = parse(a), B = parse(b)
  return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 864e5)
}
export const shiftMonth = (ym, n) => {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
const dateOf = iso => { const { y, m, d } = parse(iso); return new Date(y, m - 1, d) }
export const monthTitle = ym => dateOf(ym + '-01').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
export const monthName  = ym => dateOf(ym + '-01').toLocaleDateString('es-CO', { month: 'long' })
export const monthShort = ym => dateOf(ym + '-01').toLocaleDateString('es-CO', { month: 'short' }).replace('.', '').replace('sept', 'sep')
export const dayShort   = iso => dateOf(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' ')
export function dayLabel(iso) {
  const t = today()
  if (iso === t) return 'Hoy'
  if (iso === addDays(t, -1)) return 'Ayer'
  return dateOf(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, '').replace(' de ', ' ')
}
export const relDays = n =>
  n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 0 ? `en ${n} días` : `hace ${-n} días`

// ─── PERSISTENCIA ────────────────────────────────────────────────────────────
export function ld(k, d) {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d }
}
export function sv(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* cuota llena o modo privado */ }
}

// ─── ESTADÍSTICAS MENSUALES ──────────────────────────────────────────────────
// Un gasto con `who` lo pagaste tú por otra persona: sale de tu saldo (`lent`), pero no es gasto tuyo
// (no entra en categorías, ritmo ni presupuestos). Cuando te paga (`settled`) vuelve a tu saldo el día `settledOn` (`back`).
// Igual con las deudas propias (`debt`): un abono sale de tu saldo (`repaid`) y la plata de un préstamo entra (`borrowed`),
// pero ni lo uno es gasto ni lo otro ingreso.
export function monthTotals(tx, ym) {
  let inc = 0, exp = 0, lent = 0, back = 0, borrowed = 0, repaid = 0
  const byCat = {}
  for (const t of tx) {
    if (t.who && t.settled && (t.settledOn || t.date).startsWith(ym)) back += t.amount
    if (!t.date.startsWith(ym)) continue
    if (t.debt) { if (t.type === 'income') borrowed += t.amount; else repaid += t.amount }
    else if (t.type === 'income') inc += t.amount
    else if (t.who) lent += t.amount
    else { exp += t.amount; byCat[t.category] = (byCat[t.category] || 0) + t.amount }
  }
  return { inc, exp, lent, back, borrowed, repaid, bal: inc - exp - lent + back + borrowed - repaid, byCat }
}

/** Gasto propio por día de un mes (array con daysInMonth posiciones). */
export function dailyExpenses(tx, ym) {
  const { y, m } = parse(ym + '-01')
  const out = Array(daysInMonth(y, m)).fill(0)
  for (const t of tx) if (t.type === 'expense' && !t.who && !t.debt && t.date.startsWith(ym)) out[parse(t.date).d - 1] += t.amount
  return out
}
export const cumulative = arr => { let s = 0; return arr.map(v => (s += v)) }

/** Últimos n meses terminando en ym: [{ym, inc, exp}] */
export function lastMonths(tx, ym, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const k = shiftMonth(ym, i - (n - 1))
    const { inc, exp } = monthTotals(tx, k)
    return { ym: k, inc, exp }
  })
}

// ─── TARJETA DE CRÉDITO ──────────────────────────────────────────────────────
// Un ciclo se identifica por su fecha de corte (ISO). Una compra cae en el primer corte >= su fecha.
const cutIn = (ym, day) => { const { y, m } = parse(ym + '-01'); return `${ym}-${pad(Math.min(day, daysInMonth(y, m)))}` }
export const cycleOf = (iso, cutDay) => {
  const cut = cutIn(iso.slice(0, 7), cutDay)
  return iso <= cut ? cut : cutIn(shiftMonth(iso.slice(0, 7), 1), cutDay)
}
export const shiftCycle = (cut, n, cutDay) => cutIn(shiftMonth(cut.slice(0, 7), n), cutDay)
export const cycleStart = (cut, cutDay) => addDays(shiftCycle(cut, -1, cutDay), 1)
/** Fecha límite de pago: el primer `payDay` posterior al corte. */
export const payDateOf = (cut, payDay) => {
  const same = cutIn(cut.slice(0, 7), payDay)
  return same > cut ? same : cutIn(shiftMonth(cut.slice(0, 7), 1), payDay)
}

export const personKey = w => (w || '').trim().toLowerCase()

/** Estado del ciclo: open (en curso) | due (cerrado, por pagar) | late (vencido) | paid */
export function cycleStatus(cut, payDate, paid, t = today()) {
  if (paid) return 'paid'
  if (t <= cut) return 'open'
  return t > payDate ? 'late' : 'due'
}

/** Lo que te deben en un corte: open (en curso) | due (cerrado, por cobrar) | late (pasó tu fecha de pago y aún deben) | done (cerrado y todo cobrado → se archiva). */
export function owedState(cut, payDate, pending, t = today()) {
  if (t <= cut) return 'open'
  if (pending <= 0) return 'done'
  return t > payDate ? 'late' : 'due'
}

/** Totales por ciclo: { [cut]: { cut, own, ext, items } } */
export function groupCycles(cardTx, cutDay) {
  const map = {}
  for (const t of cardTx) {
    const key = cycleOf(t.date, cutDay)
    const c = (map[key] ||= { cut: key, own: 0, ext: 0, items: [] })
    if (t.who) c.ext += t.amount; else c.own += t.amount
    c.items.push(t)
  }
  return map
}

/** Personas con saldo: color estable (sale del nombre), lista ordenada por pendiente. */
export function peopleSummary(cardTx) {
  const map = {}
  for (const t of [...cardTx].sort((a, b) => Number(a.id) - Number(b.id))) {
    if (!t.who) continue
    const k = personKey(t.who)
    const p = (map[k] ||= { key: k, name: t.who.trim(), pending: 0, settled: 0, count: 0, items: [] })
    p.count++
    p.items.push(t)
    if (t.settled) p.settled += t.amount; else p.pending += t.amount
  }
  return Object.values(map)
    .map(p => ({ ...p, color: personColor(p.key) }))
    .sort((a, b) => b.pending - a.pending || b.settled - a.settled)
}

/** Lo mismo, contando solo una fuente (`src`: 'tx' = gastos normales, 'card' = tarjeta). Conserva nombre y color de cada persona. */
export function owedBy(people, src) {
  return people.map(p => {
    const items = p.items.filter(t => t.src === src)
    const sum = on => items.reduce((a, t) => a + (!!t.settled === on ? t.amount : 0), 0)
    return { ...p, items, count: items.length, pending: sum(false), settled: sum(true) }
  }).filter(p => p.count).sort((a, b) => b.pending - a.pending || b.settled - a.settled)
}

/** Compras ajenas agrupadas primero por corte y luego por persona. */
export function peopleByCycle(cardTx, cutDay) {
  const colors = new Map(peopleSummary(cardTx).map(p => [p.key, p.color]))
  return Object.values(groupCycles(cardTx.filter(t => t.who), cutDay))
    .map(c => {
      const people = peopleSummary(c.items).map(p => ({ ...p, color: colors.get(p.key) || p.color }))
      return {
        cut: c.cut,
        start: cycleStart(c.cut, cutDay),
        pending: people.reduce((a, p) => a + p.pending, 0),
        settled: people.reduce((a, p) => a + p.settled, 0),
        people,
      }
    })
    .sort((a, b) => b.cut.localeCompare(a.cut))
}

/** Marca como pagadas solo las compras de una persona dentro del corte indicado. */
export function setPersonCycleSettled(cardTx, key, settled, cutDay, cut) {
  return cardTx.map(t => personKey(t.who) === key && cycleOf(t.date, cutDay) === cut ? { ...t, settled } : t)
}

/** Resumen de la tarjeta a hoy: deuda propia global, extractos por pagar y ciclo en curso. */
export function cardOverview(card, cardTx, paid, t = today()) {
  const cycles = groupCycles(cardTx, card.cutDay)
  const curCut = cycleOf(t, card.cutDay)
  const list = Object.values(cycles).filter(c => !paid[c.cut])
  const debt = list.reduce((a, c) => a + c.own, 0)                // lo tuyo, sin ajenos, de todos los ciclos sin pagar
  const due = list
    .filter(c => c.cut < t && c.own > 0)
    .map(c => ({ ...c, pay: payDateOf(c.cut, card.payDay) }))
    .sort((a, b) => a.cut.localeCompare(b.cut))
  const open = cycles[curCut] || { cut: curCut, own: 0, ext: 0, items: [] }
  return { cycles, curCut, debt, due, open, daysToCut: diffDays(t, curCut), usedTotal: list.reduce((a, c) => a + c.own + c.ext, 0) }
}

/** Ritmo de un corte: lo tuyo acumulado día a día contra el corte anterior, con proyección si sigue abierto (desde el 3.er día). */
export function cyclePace(cycles, cut, cutDay, t = today()) {
  const daily = k => {
    const from = cycleStart(k, cutDay), out = Array(diffDays(from, k) + 1).fill(0)
    for (const x of cycles[k]?.items || []) if (!x.who) out[diffDays(from, x.date)] += x.amount
    return cumulative(out)
  }
  const all = daily(cut), days = all.length, prev = daily(shiftCycle(cut, -1, cutDay)).slice(0, days)
  const upto = Math.min(Math.max(diffDays(cycleStart(cut, cutDay), t) + 1, 0), days)
  const cur = all.slice(0, upto), mine = cur[upto - 1] ?? 0
  return { cur, prev, days, mine, closed: t > cut, theirs: prev[Math.min(upto, prev.length) - 1] ?? 0, proj: upto >= 3 && t < cut && mine > 0 ? Math.round((mine / upto) * days) : null }
}

/** Lo tuyo con la tarjeta en un día promedio, de lunes a domingo, en los últimos 6 cortes (o desde tu primera compra). */
export function cardWeek(cardTx, cutDay, t = today()) {
  const own = cardTx.filter(x => !x.who && x.date <= t)
  const sum = Array(7).fill(0), cnt = Array(7).fill(0)
  if (!own.length) return sum
  const dow = iso => (dateOf(iso).getDay() + 6) % 7
  const first = own.reduce((a, x) => (x.date < a ? x.date : a), t), six = cycleStart(shiftCycle(cycleOf(t, cutDay), -5, cutDay), cutDay)
  const from = first > six ? first : six
  for (let d = from; d <= t; d = addDays(d, 1)) cnt[dow(d)]++
  for (const x of own) if (x.date >= from) sum[dow(x.date)] += x.amount
  return sum.map((v, i) => (cnt[i] ? v / cnt[i] : 0))
}

// Categoría fija del gasto que se anota solo al marcar un corte como pagado (el movimiento lleva `cut` = ese corte).
export const CARD_CAT = { id: 'tarjeta', name: 'Pago de tarjeta', color: '#e8b04b' }
/** Cambia el gasto de un corte por el que se pasa (o lo quita, si el monto es 0): nunca hay dos del mismo corte. */
export function setCutPayment(tx, cut, amount, rest = {}) {
  const others = tx.filter(t => t.cut !== cut)
  return amount > 0 ? [...others, { id: uid(), type: 'expense', amount, category: CARD_CAT.id, note: `Tarjeta · corte del ${dayShort(cut)}`, date: today(), ...rest, cut }] : others
}

// ─── CUENTAS (efectivo, bancos…) ─────────────────────────────────────────────
// Opcionales: sin cuentas, todo funciona como siempre. Un movimiento puede llevar `account`;
// las transferencias mueven dinero entre cuentas sin contar como ingreso ni gasto.
export const ACCOUNT_COLORS = ['#3fb88a', '#5598e7', '#e8b04b', '#d55181', '#e66767', '#4dd0e1', '#9aa3b2']

/** Saldo de cada cuenta hoy: saldo inicial + ingresos − gastos ± transferencias. `''` = movimientos sin cuenta. */
export function accountBalances(accounts, tx, transfers = []) {
  const bal = { '': 0 }
  for (const a of accounts) bal[a.id] = a.initial || 0
  for (const t of tx) {
    const k = t.account && t.account in bal ? t.account : ''
    bal[k] += t.type === 'income' ? t.amount : t.who && t.settled ? 0 : -t.amount   // préstamo cobrado: salió y volvió a la misma cuenta
  }
  for (const t of transfers) {
    if (t.from in bal) bal[t.from] -= t.amount
    if (t.to in bal) bal[t.to] += t.amount
  }
  return bal
}

/** Lo que tienes hoy: la suma de tus cuentas (con su saldo inicial) y de lo que no tiene cuenta. */
export const totalOf = balances => Object.values(balances).reduce((a, v) => a + v, 0)

// ─── DEUDAS PROPIAS Y METAS DE AHORRO ────────────────────────────────────────
// Deuda: { id, name, amount (lo que debías, con correcciones), quota?, day? (día de pago), date (cuándo la anotaste) }.
// Sus abonos son movimientos con `debt` = id. Meta: { id, name, saved, target?, by? (fecha), date }: la plata no sale
// de tus cuentas, solo queda apartada.

/** Deuda a hoy: lo abonado, lo que falta, la próxima cuota (si tiene día de pago) y cuántas cuotas quedan. */
export function debtStatus(d, tx, t = today()) {
  const pays = tx.filter(x => x.debt === d.id && x.type === 'expense')
  const paid = pays.reduce((a, x) => a + x.amount, 0)
  const left = Math.max(d.amount - paid, 0)
  let due = null, state = left > 0 ? 'ok' : 'done'
  if (left > 0 && d.day) {
    due = cutIn(t.slice(0, 7), d.day)
    // ese mes ya está cubierto si abonaste en los 20 días antes de la fecha (o si anotaste la deuda después de ella)
    const last = pays.reduce((a, x) => (x.date > a ? x.date : a), '')
    if (last >= addDays(due, -20) || due < (d.date || '')) due = cutIn(shiftMonth(due.slice(0, 7), 1), d.day)
    const n = diffDays(t, due)
    state = n < 0 ? 'late' : n <= 5 ? 'soon' : 'ok'
  }
  const quotas = left > 0 && d.quota ? Math.ceil(left / d.quota) : null
  return { paid, left, due, state, quotas, end: quotas ? shiftMonth((due || t).slice(0, 7), quotas - 1) : null }
}

/** Meta a hoy: lo que falta, si ya está lista, cuánto apartar al mes para llegar a tiempo y dónde deberías ir (0–1). */
export function goalPlan(g, t = today()) {
  const left = g.target ? Math.max(g.target - g.saved, 0) : null
  const done = !!g.target && g.saved >= g.target
  const timed = !!g.target && !!g.by && !done
  // redondeado a miles hacia arriba: «unos $144.000 al mes» se recuerda; $143.334 no
  const perMonth = timed && g.by >= t ? Math.ceil(left / Math.max(1, Math.ceil(diffDays(t, g.by) / 30.44)) / 1000) * 1000 : null
  const span = g.by && g.date ? diffDays(g.date, g.by) : 0
  const expected = timed && span > 0 ? Math.min(1, Math.max(0, diffDays(g.date, t) / span)) : null
  return { left, done, perMonth, expected, late: timed && t > g.by }
}

/** Compras de la tarjeta para exportar: filas [fecha, corte, categoría, descripción, de quién, estado, monto] y el resumen del periodo. */
export function cardExport(cardTx, from, to, cutDay, catName) {
  const list = cardTx.filter(t => t.date >= from && t.date <= to).sort((a, b) => a.date.localeCompare(b.date))
  const sum = f => list.reduce((a, t) => a + (f(t) ? t.amount : 0), 0)
  const byCat = {}
  for (const t of list) if (!t.who) byCat[catName(t)] = (byCat[catName(t)] || 0) + t.amount
  return {
    rows: list.map(t => [t.date, cycleOf(t.date, cutDay), catName(t), t.note || '', t.who || 'Tú', t.who ? (t.settled ? 'Te pagó' : 'Te debe') : '', t.amount]),
    own: sum(t => !t.who), ext: sum(t => t.who), total: sum(() => true), back: sum(t => t.who && t.settled), owed: sum(t => t.who && !t.settled),
    cats: Object.entries(byCat).sort((a, b) => b[1] - a[1]),
    people: peopleSummary(list).map(p => [p.name, p.pending + p.settled]).sort((a, b) => b[1] - a[1]),
  }
}

/** Filas para exportar entre dos fechas (incluidas): [fecha, tipo, categoría, descripción, cuenta, persona, monto con signo].
 *  Lo que te devolvió otra persona va en su propia fila el día que te pagó: así la columna Monto suma el balance del periodo. */
export function exportRows(tx, from, to, catName, accName) {
  const inR = d => d >= from && d <= to
  const rows = []
  for (const t of tx) {
    const inc = t.type === 'income'
    if (inR(t.date)) rows.push([t.date, t.debt ? (inc ? 'Préstamo recibido' : 'Abono a deuda') : inc ? 'Ingreso' : t.who ? 'Pagaste por otra persona' : 'Gasto',
      catName(t), t.note || '', accName(t.account), t.who || '', inc ? t.amount : -t.amount])
    if (t.who && t.settled && inR(t.settledOn || t.date)) rows.push([t.settledOn || t.date, 'Te devolvieron', catName(t), t.note || '', accName(t.account), t.who, t.amount])
  }
  return rows.sort((a, b) => a[0].localeCompare(b[0]))
}

// ─── LIBRE AL DÍA ────────────────────────────────────────────────────────────
// Lo que puedes gastar sin quedarte corto hasta que te vuelva a entrar plata.

/** El día del mes en que suele entrar tu ingreso fijo: el que más plata trajo entre los que se repiten en al menos
 *  dos de los últimos 3 meses. null si no hay un patrón. */
export function guessPayday(tx, t = today()) {
  const from = addDays(t, -100), byDay = {}
  for (const x of tx) {
    if (x.type !== 'income' || x.debt || x.date < from || x.date > t) continue
    const d = parse(x.date).d, r = (byDay[d] ||= { sum: 0, months: new Set() })
    r.sum += x.amount; r.months.add(x.date.slice(0, 7))
  }
  let best = null
  for (const [d, r] of Object.entries(byDay)) if (r.months.size >= 2 && (!best || r.sum > best.sum)) best = { day: Number(d), sum: r.sum }
  return best?.day ?? null
}

/** Próximo día de pago (estrictamente después de hoy). `pay`: { mode: 'auto' | 'day' | 'quincena', day? }. */
export function nextPayday(tx, pay = {}, t = today()) {
  const auto = !pay.mode || pay.mode === 'auto'
  const day = auto ? guessPayday(tx, t) : pay.day
  const days = pay.mode === 'quincena' ? [15, 31] : day ? [day] : null
  const ym = t.slice(0, 7)
  if (!days) { const { y, m } = parse(t); return { date: `${ym}-${pad(daysInMonth(y, m))}`, source: 'month', day: null } }
  const next = [ym, shiftMonth(ym, 1)].flatMap(k => days.map(d => cutIn(k, d))).filter(d => d > t).sort()[0]
  return { date: next, source: auto ? 'auto' : 'manual', day: days.length === 1 ? days[0] : null }
}

/** Libre para gastar hoy: lo que tienes, menos lo tuyo de la tarjeta sin pagar, las cuotas que vencen antes del
 *  próximo ingreso y lo apartado en metas. `perDay` lo reparte entre los días que faltan para ese ingreso. */
export function freeToSpend({ total, tx, card, cardTx = [], cardPaid = {}, debts = [], goals = [], pay }, t = today()) {
  const next = nextPayday(tx, pay, t)
  const cardOwn = card ? cardOverview(card, cardTx, cardPaid, t).debt : 0
  const quotas = debts.reduce((a, d) => {
    const s = debtStatus(d, tx, t)
    return a + (s.left > 0 && s.due && s.due <= next.date ? Math.min(d.quota || s.left, s.left) : 0)
  }, 0)
  const saved = goals.reduce((a, g) => a + (g.saved || 0), 0)
  const free = total - cardOwn - quotas - saved
  const days = Math.max(1, diffDays(t, next.date))
  return { free, perDay: Math.floor(free / days), days, next: next.date, source: next.source, day: next.day, total, cardOwn, quotas, saved }
}
