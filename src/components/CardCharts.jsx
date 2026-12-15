import { useMemo, useState } from 'react'
import { ChartColumn, ReceiptText, TrendingUp, Users } from 'lucide-react'
import { Empty } from './ui'
import { ChartPanel, Legend } from './charts/kit'
import Columns from './charts/Columns'
import CycleStrip from './charts/CycleStrip'
import Donut from './charts/Donut'
import Pace from './charts/Pace'
import { fmt, cyclePace, cardWeek, cycleStart, dayShort, monthShort, payDateOf, peopleSummary, personKey, shiftCycle } from '../finance'

const OWN_EXT = [{ name: 'Tuyo', color: 'var(--own)' }, { name: 'De otros', color: 'var(--ext)' }]
const LEGEND = OWN_EXT.map(s => ({ label: s.name, color: s.color }))
const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const plural = d => (d.endsWith('s') ? d : d + 's')
const cap = s => s[0].toUpperCase() + s.slice(1)
const pct = (v, total) => Math.round((v / total) * 100) + '%'

/** Lista ordenada con barras; tocar una fila muestra esas compras. */
function Rank({ rows, total, onPick, active, setActive }) {
  return (
    <ol className="rank">
      {rows.map(r => (
        <li key={r.id}>
          <button onClick={() => onPick(r.id)} className={active && active !== r.id ? 'dim' : ''} aria-label={`${r.name}: ${fmt(r.value)}, ${pct(r.value, total)}. Ver compras`}
            onPointerEnter={() => setActive?.(r.id)} onPointerLeave={() => setActive?.(null)} onFocus={() => setActive?.(r.id)} onBlur={() => setActive?.(null)}>
            <span className="rank-top"><i style={{ background: r.color }} />{r.name}<em className="num">{fmt(r.value)}</em></span>
            <span className="rank-bar"><b style={{ width: `${(r.value / rows[0].value) * 100}%`, background: r.color }} /></span>
          </button>
        </li>
      ))}
    </ol>
  )
}

/** Pestaña «Gráficas» de la tarjeta. Todo es del ciclo elegido (`cut`), salvo «Ciclo a ciclo» y «Días de la semana». */
export default function CardCharts({ card, cardTx, co, cut, onPickCut, getCat, onFilter }) {
  const [active, setActive] = useState(null)
  const cyc = co.cycles[cut] || { own: 0, ext: 0, items: [] }
  const start = cycleStart(cut, card.cutDay), pay = payDateOf(cut, card.payDay)
  const range = `${dayShort(start)} – ${dayShort(cut)}`

  const byDay = useMemo(() => {
    const out = {}
    for (const t of cyc.items) { const d = (out[t.date] ||= { own: 0, ext: 0 }); d[t.who ? 'ext' : 'own'] += t.amount }
    return out
  }, [cyc.items])
  const pace = useMemo(() => cyclePace(co.cycles, cut, card.cutDay), [co, cut, card.cutDay])
  const week = useMemo(() => cardWeek(cardTx, card.cutDay), [cardTx, card.cutDay])
  const when = pace.closed ? '' : ' a esta altura'
  const top = week.indexOf(Math.max(...week))

  const cats = useMemo(() => {
    const sum = {}
    for (const t of cyc.items) if (!t.who) sum[t.category] = (sum[t.category] || 0) + t.amount
    return Object.entries(sum).map(([id, value]) => { const c = getCat('expense', id); return { id, value, name: c.name, color: c.color } }).sort((a, b) => b.value - a.value)
  }, [cyc.items, getCat])

  const users = useMemo(() => {
    const colors = new Map(peopleSummary(cardTx).map(p => [p.key, p.color]))     // cada persona conserva su color en todos los ciclos
    return [...(cyc.own > 0 ? [{ id: 'own', name: 'Tú', color: 'var(--own)', value: cyc.own }] : []),
      ...peopleSummary(cyc.items).map(p => ({ id: personKey(p.name), name: p.name, color: colors.get(p.key), value: p.pending + p.settled }))].sort((a, b) => b.value - a.value)
  }, [cyc, cardTx])

  const history = Array.from({ length: 6 }, (_, i) => shiftCycle(co.curCut, i - 5, card.cutDay)).map(k => {
    const c = co.cycles[k]
    return { key: k, label: monthShort(k.slice(0, 7)), values: [c?.own || 0, c?.ext || 0], pay: payDateOf(k, card.payDay) }
  })

  if (!cardTx.length) return (
    <div className="panel" role="tabpanel" aria-label="Gráficas de la tarjeta">
      <Empty Icon={ChartColumn} title="Tus gráficas aparecen con la primera compra">Verás tu ritmo, en qué categorías se va, quién usa la tarjeta y qué días gastas más.</Empty>
    </div>
  )

  return (
    <div className="grid g2" role="tabpanel" aria-label="Gráficas de la tarjeta">
      <ChartPanel title="Tu ritmo en este ciclo" sub="Lo tuyo acumulado día a día, contra el ciclo anterior"
        table={{ head: ['Día', 'Este ciclo', 'Ciclo anterior'], rows: Array.from({ length: pace.days }, (_, d) => [d + 1, pace.cur[d] != null ? fmt(pace.cur[d]) : '—', pace.prev[d] != null ? fmt(pace.prev[d]) : '—']) }}>
        {pace.cur.length > 0 && (pace.mine > 0 || pace.prev.at(-1) > 0) ? (
          <div style={{ '--expense': 'var(--own)' }}>
            <p className="insight">
              {pace.closed ? 'Gastaste' : 'Llevas'} <b className="num">{fmt(pace.mine)}</b>{pace.theirs > 0 && (pace.mine === pace.theirs ? `, lo mismo que en el ciclo anterior${when}`
                : <>, <b>{fmt(Math.abs(pace.mine - pace.theirs))} {pace.mine < pace.theirs ? 'menos' : 'más'}</b> que en el ciclo anterior{when}</>)}.
              {pace.proj != null && <> A este ritmo cerrarías cerca de <b className="num">{fmt(pace.proj)}</b>.</>}
            </p>
            <Pace cur={pace.cur} prev={pace.prev} days={pace.days} proj={pace.proj} label="Este ciclo" prevLabel="Ciclo anterior" />
            <Legend items={[{ label: 'Este ciclo', color: 'var(--own)' }, { label: 'Ciclo anterior', color: 'var(--muted)', dash: true }, ...(pace.proj != null ? [{ label: 'Proyección', color: 'var(--text-2)', dash: true }] : [])]} />
          </div>
        ) : <Empty Icon={TrendingUp} title="Aún no hay ritmo que mostrar">Cuando registres compras tuyas en este ciclo, aquí verás si vas más rápido o más lento que en el anterior.</Empty>}
      </ChartPanel>

      <ChartPanel title="Pulso del ciclo" sub="Gasto por día hasta tu fecha de pago"
        table={{ head: ['Día', 'Tuyo', 'De otros'], rows: Object.keys(byDay).sort().map(d => [dayShort(d), fmt(byDay[d].own), fmt(byDay[d].ext)]) }}>
        <CycleStrip start={start} cut={cut} pay={pay} byDay={byDay} />
        <Legend items={LEGEND} />
      </ChartPanel>

      <ChartPanel title="¿En qué usas la tarjeta?" sub={`Solo lo tuyo · ${range}`}
        table={{ head: ['Categoría', 'Gastado', '% de lo tuyo'], rows: cats.map(c => [c.name, fmt(c.value), pct(c.value, cyc.own)]) }}>
        {cats.length ? (
          <div className="donut-row">
            <Donut data={cats} total={cyc.own} active={active} setActive={setActive} onPick={id => onFilter('own', id)} centerLabel="Lo tuyo" size={220} />
            <Rank rows={cats} total={cyc.own} active={active} setActive={setActive} onPick={id => onFilter('own', id)} />
          </div>
        ) : <Empty Icon={ReceiptText} title="Sin compras tuyas en este ciclo">Aquí verás en qué categorías se va lo que pagas con la tarjeta.</Empty>}
      </ChartPanel>

      <ChartPanel title="¿Quién usa tu tarjeta?" sub={`Compras de cada persona · ${range}`}
        table={{ head: ['Persona', 'Compras', '% del ciclo'], rows: users.map(u => [u.name, fmt(u.value), pct(u.value, cyc.own + cyc.ext)]) }}>
        {users.length ? (
          <>
            <p className="insight">{cyc.ext > 0
              ? <>De cada $100 de este ciclo, <b className="num">${Math.round((cyc.ext / (cyc.own + cyc.ext)) * 100)}</b> son de otras personas.</>
              : 'En este ciclo solo la has usado tú.'}</p>
            <Rank rows={users} total={cyc.own + cyc.ext} onPick={id => onFilter(id, '')} />
          </>
        ) : <Empty Icon={Users} title="Sin compras en este ciclo">Aquí verás cuánto compró cada persona con tu tarjeta.</Empty>}
      </ChartPanel>

      <ChartPanel title="Ciclo a ciclo" sub="Cada columna es un ciclo · toca una para abrirlo"
        table={{ head: ['Ciclo (corte)', 'Tuyo', 'De otros', 'Pago'], rows: history.map(h => [dayShort(h.key), fmt(h.values[0]), fmt(h.values[1]), dayShort(h.pay)]) }}>
        <Columns data={history} series={OWN_EXT} mode="stack" selected={cut} onPick={onPickCut} title={d => `Ciclo del ${dayShort(d.key)}`} />
        <Legend items={LEGEND} />
      </ChartPanel>

      <ChartPanel title="Días de la semana" sub="Lo tuyo en un día promedio, en los últimos 6 ciclos"
        table={{ head: ['Día', 'Promedio'], rows: DAYS.map((d, i) => [cap(d), fmt(week[i])]) }}>
        {week[top] > 0 ? (
          <>
            <p className="insight">Los <b>{plural(DAYS[top])}</b> es cuando más usas la tarjeta: <b className="num">{fmt(week[top])}</b> en promedio.</p>
            <Columns data={DAYS.map((d, i) => ({ key: d, label: cap(d).slice(0, 3), values: [week[i]] }))} series={[{ name: 'Promedio', color: 'var(--own)' }]} mode="stack" title={d => cap(d.key)} />
          </>
        ) : <Empty Icon={ReceiptText} title="Todavía no hay compras tuyas">Con unas cuantas compras verás qué días usas más la tarjeta.</Empty>}
      </ChartPanel>
    </div>
  )
}
