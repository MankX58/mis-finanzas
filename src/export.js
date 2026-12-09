// Arma y descarga el Excel de «Exportar». Se carga solo al exportar: no pesa en el arranque de la app.
import { workbook } from './xlsx'
import { exportRows } from './finance'

const byDate = (a, b) => a.date.localeCompare(b.date)
const DATE = { h: 'Fecha', w: 12, t: 'date' }, MONEY = { h: 'Monto', w: 15, t: 'money' }

export function downloadExport({ tx, transfers, cardTx, accounts, getCat, from, to, label }) {
  const acc = id => accounts.find(a => a.id === id)?.name || ''
  const inR = t => t.date >= from && t.date <= to
  const rows = exportRows(tx, from, to, t => getCat(t.type, t.category).name, acc)
  const sum = kind => rows.reduce((a, r) => a + (r[1] === kind ? r[6] : 0), 0)
  const byCat = {}
  for (const r of rows) if (r[1] === 'Gasto') byCat[r[2]] = (byCat[r[2]] || 0) - r[6]
  const lines = [['Entró', sum('Ingreso')], ['Gastaste', sum('Gasto')], ['Pagaste por otras personas', sum('Pagaste por otra persona')],
    ['Te devolvieron', sum('Te devolvieron')], ['Te prestaron', sum('Préstamo recibido')], ['Abonaste a deudas', sum('Abono a deuda')]]
    .filter(([, v], i) => i < 2 || v)                      // entró y gastaste siempre; lo demás solo si hubo
  const cats = Object.entries(byCat).sort((x, y) => y[1] - x[1])

  const sheets = [
    { name: 'Resumen', title: `Mis Finanzas ${label}`, rows: [...lines, ['Balance del periodo', rows.reduce((a, r) => a + r[6], 0), 1],
      ...(cats.length ? [[], ['Gasto por categoría', null, 1], ...cats] : [])] },
    { name: 'Movimientos', rows, cols: [DATE, { h: 'Tipo', w: 24 }, { h: 'Categoría', w: 18 }, { h: 'Descripción', w: 34 }, { h: 'Cuenta', w: 16 }, { h: 'Persona', w: 14 }, MONEY] },
  ]
  const moves = transfers.filter(inR).sort(byDate)
  if (moves.length) sheets.push({ name: 'Entre cuentas', cols: [DATE, { h: 'Sale de', w: 18 }, { h: 'Llega a', w: 18 }, { h: 'Descripción', w: 30 }, MONEY],
    rows: moves.map(t => [t.date, acc(t.from) || 'Cuenta borrada', acc(t.to) || 'Cuenta borrada', t.note || '', t.amount]) })
  const card = cardTx.filter(inR).sort(byDate)
  if (card.length) sheets.push({ name: 'Tarjeta', cols: [DATE, { h: 'Categoría', w: 18 }, { h: 'Descripción', w: 30 }, { h: 'De quién', w: 14 }, { h: 'Estado', w: 12 }, MONEY],
    rows: card.map(t => [t.date, getCat('expense', t.category).name, t.note || '', t.who || 'Tú', t.who ? (t.settled ? 'Te pagó' : 'Te debe') : '', t.amount]) })

  const blob = new Blob(workbook(sheets), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `mis-finanzas_${from}_a_${to}.xlsx` })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
