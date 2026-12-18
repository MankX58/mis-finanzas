import { useMemo, useState } from 'react'
import { TrendingUp } from 'lucide-react'
import { Empty, Tabs } from './ui'
import { ChartPanel, Legend } from './charts/kit'
import Pace from './charts/Pace'
import Columns from './charts/Columns'
import Calendar from './charts/Calendar'
import { fmt, fmtSigned, monthTitle, monthName, monthShort, shiftMonth, dailyExpenses, cumulative, lastMonths, daysInMonth, thisMonth, today, ld, sv } from '../finance'

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const CHARTS = [{ value: 'ritmo', label: 'Ritmo' }, { value: 'meses', label: '6 meses' }, { value: 'dias', label: 'Por día' }]

/** Análisis del mes en Inicio: un gráfico a la vez. Va en su propio archivo y se carga después de la pantalla. */
export default function Analysis({ tx, month, setMonth, style }) {
  const [chart, setChartState] = useState(() => ld('mf_resumen_chart', 'ritmo'))
  const setChart = c => { setChartState(c); sv('mf_resumen_chart', c) }
  const now = thisMonth()
  const prevName = monthName(shiftMonth(month, -1))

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

  // semana tipo: promedio por día de la semana, últimos 3 meses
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
    return { avg, top: avg.indexOf(Math.max(...avg)) }
  }, [tx, month, now])

  const flow = useMemo(() => lastMonths(tx, month, 6), [tx, month])

  const analysis = {
    ritmo: {
      sub: 'Gasto acumulado día a día, contra el mes anterior',
      table: { head: ['Día', monthName(month), prevName], rows: pace.daily.map((_, d) => [d + 1, pace.cur[d] != null ? fmt(pace.cur[d]) : '—', pace.prevCum[d] != null ? fmt(pace.prevCum[d]) : '—']) },
      body: pace.upto > 0 && (pace.mine > 0 || pace.prevCum.at(-1) > 0) ? (
        <>
          <p className="insight">
            {pace.theirs > 0 ? (
              <>Llevas <b className="num">{fmt(pace.mine)}</b>, <b className={pace.mine <= pace.theirs ? 'good' : 'out'}>{fmt(Math.abs(pace.mine - pace.theirs))} {pace.mine <= pace.theirs ? 'menos' : 'más'}</b> que en {prevName} a esta altura.</>
            ) : (<>Llevas <b className="num">{fmt(pace.mine)}</b> gastados.</>)}
            {pace.proj != null && <> A este ritmo cerrarías cerca de <b className="num">{fmt(pace.proj)}</b>.</>}
          </p>
          <Pace cur={pace.cur} prev={pace.prevCum} days={pace.dim} proj={pace.proj} label={monthName(month)} prevLabel={prevName} />
          <Legend items={[{ label: monthName(month), color: 'var(--spent)' }, { label: prevName, color: 'var(--muted)', dash: true }, ...(pace.proj != null ? [{ label: 'Proyección', color: 'var(--text-2)', dash: true }] : [])]} />
        </>
      ) : <Empty Icon={TrendingUp} title="Aún no hay ritmo que mostrar">{month > now ? 'Este mes todavía no empieza.' : 'Cuando registres gastos este mes, aquí verás si vas más rápido o más lento que el anterior.'}</Empty>,
    },
    meses: {
      sub: 'Ingresos y gastos de los últimos 6 meses. Toca un mes para verlo',
      table: { head: ['Mes', 'Ingresos', 'Gastos', 'Balance'], rows: flow.map(f => [monthTitle(f.ym), fmt(f.inc), fmt(f.exp), fmtSigned(f.inc - f.exp)]) },
      body: (
        <>
          <Columns data={flow.map(f => ({ key: f.ym, label: monthShort(f.ym), values: [f.inc, f.exp], bal: f.inc - f.exp }))}
            series={[{ name: 'Ingresos', color: 'var(--earned)' }, { name: 'Gastos', color: 'var(--spent)' }]}
            selected={month} onPick={setMonth} title={d => monthTitle(d.key)} />
          <Legend items={[{ label: 'Ingresos', color: 'var(--earned)' }, { label: 'Gastos', color: 'var(--spent)' }]} />
        </>
      ),
    },
    dias: {
      sub: 'Qué días gastas más: más intenso, más gastado',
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
  return (
    <ChartPanel className="rise" style={style} title="Análisis" sub={A.sub} table={A.table}
      top={<Tabs label="Tipo de análisis" value={chart} onChange={setChart} options={CHARTS} />}>
      <div role="tabpanel" key={chart}>{A.body}</div>
    </ChartPanel>
  )
}
