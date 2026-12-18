import { useEffect, useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Download, EyeOff, FileJson, FileSpreadsheet, Info, LogOut, Plus, Tags, Trash2, Wallet } from 'lucide-react'
import MonthHead from '../components/MonthHead'
import { Avatar, Empty, Seg, hasMouse } from '../components/ui'
import { fmt, fmtSigned, monthName, thisMonth, dayShort, ld, sv, totalOf } from '../finance'
import OtherApps from '../components/OtherApps'

// En modo discreto tampoco se ve el correo completo (una captura de pantalla no lo deja ver).
const maskEmail = e => (e || '').replace(/^(.).*(@.*)$/, '$1•••$2')
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

const TITLES = {
  cuenta: ['Tu cuenta', 'Sesión, correo y borrar la cuenta.'],
  cuentas: ['Cuentas y saldos', 'Dónde está tu plata: efectivo, bancos y billeteras.'],
  categorias: ['Categorías', 'Los grupos en los que ordenas lo que entra y sale.'],
  ingreso: ['Día de pago', 'Con esto la app reparte lo que tienes libre entre los días que faltan para tu próximo ingreso.'],
  privacidad: ['Modo discreto', 'Cambia todas las cifras por $ •••••, para abrir la app frente a otros o en una captura de pantalla.'],
  datos: ['Tus datos', 'Son tuyos. Llévatelos cuando quieras: el archivo completo sirve de copia de seguridad.'],
  acerca: ['Acerca de', 'Documentos legales y otras apps del mismo autor.'],
}
const PAY_LABEL = { auto: 'Automático', day: 'Día fijo', quincena: 'Quincenal' }

/** Ajustes como en cualquier app: en el celular, una lista agrupada que abre cada sección (Atrás vuelve a la lista);
 *  en el PC, el menú a la izquierda y la sección a la derecha. */
export default function Ajustes(props) {
  const { user, onSignOut, cats, accounts = [], balances = {}, hidden, settings, free } = props
  const [wide, setWide] = useState(() => matchMedia('(min-width:900px)').matches)
  useEffect(() => {
    const mq = matchMedia('(min-width:900px)')
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  // Un enlace desde otra pantalla («Cambiar cuándo te pagan») abre su sección una sola vez.
  const [jump] = useState(() => ld('mf_ajustes_open', null))
  useEffect(() => { localStorage.removeItem('mf_ajustes_open') }, [])
  const [picked, setPicked] = useState(() => jump || null)       // sección abierta en el celular (null = la lista)
  const [last, setLast] = useState(() => jump || ld('mf_ajustes_view', 'cuenta'))   // la que se ve en el PC
  const section = wide ? (TITLES[last] ? last : 'cuenta') : picked

  // En el celular, abrir una sección suma una entrada al historial: el botón Atrás de Android vuelve a la lista.
  useEffect(() => {
    if (wide || !picked) return
    if (history.state?.ajustes !== picked) history.pushState({ ajustes: picked }, '')
    const onPop = () => setPicked(null)
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [wide, picked])
  const open = id => { sv('mf_ajustes_view', id); setLast(id); if (!wide) { setPicked(id); scrollTo(0, 0) } }
  const back = () => history.back()

  const [out, setOut] = useState('')   // '' · 'busy' · 'pending' (quedaron cambios sin subir)
  const signOut = async keep => {
    setOut('busy')
    if (await onSignOut(keep) === 'pending') { setOut('pending'); if (!wide) setPicked('cuenta') }
  }

  const pay = settings.pay?.mode || 'auto'
  const GROUPS = [
    { label: 'Tu dinero', items: [
      { id: 'cuentas', Icon: Wallet, label: 'Cuentas y saldos', sub: accounts.length ? `${plural(accounts.length, 'cuenta', 'cuentas')} · ${fmtSigned(totalOf(balances))}` : 'Efectivo, bancos y billeteras' },
      { id: 'categorias', Icon: Tags, label: 'Categorías', sub: `${(cats.expense || []).length} de gasto · ${(cats.income || []).length} de ingreso` },
      { id: 'ingreso', Icon: CalendarDays, label: 'Día de pago', sub: `${PAY_LABEL[pay]} · próximo ${dayShort(free.next)}` },
    ] },
    { label: 'Privacidad y datos', items: [
      { id: 'privacidad', Icon: EyeOff, label: 'Modo discreto', sub: hidden ? 'Cifras ocultas ahora' : 'Cifras visibles' },
      { id: 'datos', Icon: Download, label: 'Tus datos', sub: 'Copia de seguridad y Excel' },
    ] },
    { label: 'Más', items: [
      { id: 'acerca', Icon: Info, label: 'Acerca de', sub: 'Términos, privacidad y otras apps' },
    ] },
  ]

  const menu = (
    <nav className="set-nav" aria-label="Secciones de ajustes">
      <button type="button" className="set-profile" onClick={() => open('cuenta')} aria-current={wide && section === 'cuenta' ? 'page' : undefined}>
        <Avatar user={user} size={wide ? 40 : 52} />
        <span className="set-row-txt"><b>{user.name || 'Tu cuenta'}</b><small>{hidden ? maskEmail(user.email) : user.email || 'Sin conexión'}</small></span>
        <ChevronRight className="set-chev" aria-hidden="true" />
      </button>
      {GROUPS.map(g => (
        <div key={g.label} className="set-group">
          <h2 className="set-group-h">{g.label}</h2>
          <ul className="set-rows">
            {g.items.map(({ id, Icon, label, sub }) => (
              <li key={id}>
                <button type="button" className="set-row" onClick={() => open(id)} aria-current={wide && section === id ? 'page' : undefined}>
                  <Icon className="set-ico" aria-hidden="true" />
                  <span className="set-row-txt"><b>{label}</b><small>{sub}</small></span>
                  <ChevronRight className="set-chev" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!wide && (
        <ul className="set-rows set-out">
          <li><button type="button" className="set-row" onClick={() => signOut()} disabled={out === 'busy'}>
            <LogOut className="set-ico" aria-hidden="true" /><span className="set-row-txt"><b>{out === 'busy' ? 'Cerrando sesión…' : 'Cerrar sesión'}</b></span>
          </button></li>
        </ul>
      )}
    </nav>
  )

  const [title, desc] = TITLES[section] || []
  const page = section && (
    <section className="set-page" aria-labelledby="set-page-h" key={section}>
      {wide
        ? <header className="set-page-head"><h2 id="set-page-h">{title}</h2><p className="muted">{desc}</p></header>
        : <header className="set-page-head">
            <button type="button" className="set-back" onClick={back}><ChevronLeft aria-hidden="true" />Ajustes</button>
            <h1 id="set-page-h">{title}</h1><p className="muted">{desc}</p>
          </header>}
      {section === 'cuenta' && <AccountSec {...props} out={out} setOut={setOut} signOut={signOut} />}
      {section === 'cuentas' && <AccountsSec {...props} />}
      {section === 'categorias' && <CatsSec {...props} />}
      {section === 'ingreso' && <PaySec {...props} />}
      {section === 'privacidad' && <DiscreetSec {...props} />}
      {section === 'datos' && <DataSec {...props} />}
      {section === 'acerca' && <AboutSec />}
    </section>
  )

  if (!wide && page) return <div className="view set-view">{page}</div>
  return (
    <div className="view set-view">
      <MonthHead title="Ajustes" sub={wide ? 'Tu cuenta, tu dinero y tu privacidad.' : undefined} />
      {wide ? <div className="set-shell">{menu}{page}</div> : menu}
    </div>
  )
}

// ─── secciones ────────────────────────────────────────────────────────────────

function AccountSec({ user, hidden, out, setOut, signOut, onDeleteAccount }) {
  const [del, setDel] = useState(null)   // null · { text, busy, err }
  const remove = async () => {
    setDel(d => ({ ...d, busy: true, err: '' }))
    try { await onDeleteAccount() } catch {
      setDel(d => ({ ...d, busy: false, err: 'No se pudo borrar. Revisa tu conexión e inténtalo otra vez; no se borró nada.' }))
    }
  }
  return (
    <>
      <div className="panel set-me">
        <Avatar user={user} size={56} />
        <span className="set-row-txt"><b>{user.name || 'Tu cuenta'}</b><small>{hidden ? maskEmail(user.email) : user.email}</small></span>
      </div>
      <div className="panel">
        <h3 className="set-h">Sesión</h3>
        {out === 'pending' ? (
          <div className="out-ask" role="alertdialog" aria-label="Cambios sin guardar">
            <p>Hay cambios que todavía no se subieron a la nube (parece que no hay internet). ¿Qué hacemos con ellos en este dispositivo?</p>
            <button className="btn btn-brass" onClick={() => signOut(true)}>Guardarlos para la próxima</button>
            <button className="btn btn-danger" onClick={() => signOut(false)}>Borrarlos y salir</button>
            <button className="btn btn-ghost" onClick={() => setOut('')}>Seguir aquí</button>
          </div>
        ) : (
          <>
            <p className="muted set-p">Al salir se borra la copia de tus datos guardada en este dispositivo. Tus datos siguen en la nube.</p>
            <button className="btn btn-ghost" onClick={() => signOut()} disabled={out === 'busy'}><LogOut aria-hidden="true" />{out === 'busy' ? 'Cerrando…' : 'Cerrar sesión'}</button>
          </>
        )}
      </div>
      <div className="panel danger-zone">
        <h3 className="set-h">Borrar mi cuenta</h3>
        <p className="muted set-p">Se borran de la nube tus movimientos, tarjeta, presupuestos, metas y deudas, y tu cuenta de acceso. No se puede deshacer: si quieres una copia, descárgala antes en «Tus datos».</p>
        {!del ? (
          <button className="btn btn-danger" onClick={() => setDel({ text: '', busy: false, err: '' })}><Trash2 aria-hidden="true" />Borrar mis datos y mi cuenta</button>
        ) : (
          <form onSubmit={e => { e.preventDefault(); if (del.text.trim().toUpperCase() === 'BORRAR') remove() }}>
            <label className="field"><span className="lbl">Para confirmar, escribe BORRAR</span>
              <input className="input" value={del.text} onChange={e => setDel(d => ({ ...d, text: e.target.value }))} autoComplete="off" autoCapitalize="characters" autoFocus={hasMouse()} /></label>
            {del.err && <p className="err" role="alert">{del.err}</p>}
            <div className="set-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setDel(null)} disabled={del.busy}>Cancelar</button>
              <button className="btn btn-danger" disabled={del.busy || del.text.trim().toUpperCase() !== 'BORRAR'}>{del.busy ? 'Borrando…' : 'Borrar todo'}</button>
            </div>
          </form>
        )}
      </div>
    </>
  )
}

function AccountsSec({ accounts = [], balances = {}, onNewAccount, onEditAccount }) {
  if (!accounts.length) return (
    <div className="panel acc-intro">
      <span className="acc-intro-ico" aria-hidden="true"><Wallet /></span>
      <div>
        <h3>¿Tu dinero está en varios lados?</h3>
        <p className="muted">Crea una cuenta para el efectivo y otra para cada banco o billetera (Nequi, Daviplata…). Así sabes cuánto tienes en cada una. Es opcional.</p>
        <ol className="steps">
          <li><b>Crea tus cuentas</b> con lo que tienes hoy en cada una.</li>
          <li><b>Al anotar</b> un gasto o ingreso, elige de qué cuenta sale o a cuál entra.</li>
          <li><b>Usa «Mover»</b> cuando pases plata de una a otra, como al sacar del cajero.</li>
        </ol>
        <button className="btn btn-brass" onClick={onNewAccount}><Plus aria-hidden="true" />Crear mi primera cuenta</button>
      </div>
    </div>
  )
  return (
    <>
      <div className="section-h">
        <p className="acc-total">Tienes <b className="num">{fmtSigned(totalOf(balances))}</b> en total</p>
        <span className="spacer" />
        <button className="btn btn-brass btn-sm" onClick={onNewAccount}><Plus aria-hidden="true" />Nueva cuenta</button>
      </div>
      <ul className="set-rows">
        {accounts.map(a => (
          <li key={a.id}>
            <button type="button" className="set-row" onClick={() => onEditAccount(a)} aria-label={`${a.name}, saldo ${fmtSigned(balances[a.id] || 0)}. Editar`}>
              <i className="dot" style={{ background: a.color }} aria-hidden="true" />
              <span className="set-row-txt"><b>{a.name}</b><small>Empezó con {fmt(a.initial || 0)}</small></span>
              <b className={`num set-val ${(balances[a.id] || 0) < 0 ? 'neg' : ''}`}>{fmtSigned(balances[a.id] || 0)}</b>
              <ChevronRight className="set-chev" aria-hidden="true" />
            </button>
          </li>
        ))}
        {balances[''] !== 0 && (
          <li className="set-row is-static">
            <i className="dot" style={{ background: 'var(--line-2)' }} aria-hidden="true" />
            <span className="set-row-txt"><b>Sin cuenta</b><small>Movimientos sin asignar: ábrelos y elige una cuenta</small></span>
            <b className="num set-val">{fmtSigned(balances[''])}</b>
          </li>
        )}
      </ul>
    </>
  )
}

function CatsSec({ cats, tx, onNew, onEdit }) {
  const [type, setType] = useState('expense')
  const month = thisMonth()
  const stats = useMemo(() => {
    const s = {}
    for (const t of tx) {
      const r = (s[t.type + ':' + t.category] ||= { n: 0, mes: 0 })
      r.n++
      if (t.date.startsWith(month)) r.mes += t.amount
    }
    return s
  }, [tx, month])
  const list = cats[type] || []
  return (
    <>
      <div className="section-h">
        <Seg label="Tipo de categoría" value={type} onChange={setType} options={[{ value: 'expense', label: 'De gasto', cls: 'exp', Icon: ArrowDownRight }, { value: 'income', label: 'De ingreso', cls: 'inc', Icon: ArrowUpRight }]} />
        <span className="spacer" />
        <button className="btn btn-brass btn-sm" onClick={() => onNew(type)}><Plus aria-hidden="true" />Nueva</button>
      </div>
      {list.length === 0 ? (
        <div className="panel"><Empty Icon={Tags} title="Sin categorías" action={<button className="btn btn-brass" onClick={() => onNew(type)}>Crear una categoría</button>}>Las categorías te ayudan a saber en qué se va tu plata. Crea la primera.</Empty></div>
      ) : (
        <>
          <p className="muted cat-note">{type === 'expense' ? 'Gastado' : 'Recibido'} en {monthName(month)}. Toca una categoría para editarla.</p>
          <ul className="set-rows">
            {list.map(c => {
              const st = stats[type + ':' + c.id] || { n: 0, mes: 0 }
              return (
                <li key={c.id}>
                  <button type="button" className="set-row" onClick={() => onEdit(type, c)} aria-label={`${c.name}: ${plural(st.n, 'movimiento', 'movimientos')}, ${fmt(st.mes)} este mes. Editar`}>
                    <i className="dot" style={{ background: c.color }} aria-hidden="true" />
                    <span className="set-row-txt"><b>{c.name}</b><small>{st.n ? plural(st.n, 'movimiento', 'movimientos') : 'Sin movimientos'}</small></span>
                    <span className={`num set-val ${st.mes > 0 ? '' : 'muted'}`}>{fmt(st.mes)}</span>
                    <ChevronRight className="set-chev" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}

const PAY_SOURCE = { auto: 'según tus ingresos de los últimos meses', manual: 'según lo que pusiste aquí', month: 'el fin de mes, porque aún no vemos un ingreso que se repita' }

function PaySec({ settings, onSettings, free }) {
  const pay = settings.pay || { mode: 'auto' }
  const [day, setDay] = useState(String(pay.day || ''))
  const setPay = p => onSettings({ pay: p })
  const pick = m => {
    if (m !== 'day') return setPay({ mode: m })
    const n = Number(day) || 30
    setDay(String(n)); setPay({ mode: 'day', day: n })
  }
  const saveDay = v => {
    setDay(v)
    const n = Number(v)
    if (n >= 1 && n <= 31) setPay({ mode: 'day', day: n })
  }
  return (
    <div className="panel">
      <Seg full label="Cuándo te pagan" value={pay.mode === 'day' || pay.mode === 'quincena' ? pay.mode : 'auto'} onChange={pick}
        options={[{ value: 'auto', label: 'Automático' }, { value: 'day', label: 'Día fijo' }, { value: 'quincena', label: 'Quincenal' }]} />
      {pay.mode === 'day' && (
        <label className="field pay-day"><span className="lbl">Día del mes</span>
          <input className="input num" inputMode="numeric" value={day} onChange={e => saveDay(e.target.value.replace(/\D/g, '').slice(0, 2))} aria-describedby="pay-hint" /></label>
      )}
      <p className="hint" id="pay-hint">Próximo ingreso: <b>{dayShort(free.next)}</b>, {pay.mode === 'quincena' ? 'los días 15 y último de cada mes' : PAY_SOURCE[free.source]}.</p>
    </div>
  )
}

/** Interruptor con título y explicación (el mismo de «Lo pagué por otra persona»). */
const Switch = ({ on, onToggle, title, sub }) => (
  <button type="button" className="switch" aria-pressed={on} onClick={onToggle}>
    <span className="knob" aria-hidden="true" />
    <span><b>{title}</b><small>{sub}</small></span>
  </button>
)

function DiscreetSec({ hidden, onToggleHidden }) {
  const [byDefault, setByDefault] = useState(() => ld('mf_discreet_default', false))
  const [onLeave, setOnLeave] = useState(() => ld('mf_discreet_on_leave', false))
  return (
    <div className="panel privacy">
      <div className="set-list">
        <Switch on={hidden} onToggle={onToggleHidden} title="Ocultar las cifras ahora" sub="También con el ojo de arriba o, en el PC, con la tecla H." />
        <Switch on={byDefault} onToggle={() => { sv('mf_discreet_default', !byDefault); setByDefault(!byDefault) }}
          title="Abrir siempre con las cifras ocultas" sub="Solo en este dispositivo." />
        <Switch on={onLeave} onToggle={() => { sv('mf_discreet_on_leave', !onLeave); setOnLeave(!onLeave) }}
          title="Ocultarlas al salir de la app" sub="Si cambias de app o bloqueas la pantalla, al volver están ocultas." />
      </div>
    </div>
  )
}

function DataSec({ onExportAll, onExport }) {
  return (
    <ul className="set-rows">
      <li><button type="button" className="set-row" onClick={onExportAll}>
        <FileJson className="set-ico" aria-hidden="true" />
        <span className="set-row-txt"><b>Descargar todos mis datos</b><small>Un archivo con todo: sirve de copia de seguridad</small></span>
        <Download className="set-chev" aria-hidden="true" />
      </button></li>
      <li><button type="button" className="set-row" onClick={onExport}>
        <FileSpreadsheet className="set-ico" aria-hidden="true" />
        <span className="set-row-txt"><b>Movimientos en Excel</b><small>Elige el periodo y descarga una hoja de cálculo</small></span>
        <Download className="set-chev" aria-hidden="true" />
      </button></li>
    </ul>
  )
}

function AboutSec() {
  return (
    <>
      <ul className="set-rows">
        <li><a className="set-row" href="/terminos.html" target="_blank" rel="noreferrer">
          <span className="set-row-txt"><b>Términos y condiciones</b></span><ChevronRight className="set-chev" aria-hidden="true" />
        </a></li>
        <li><a className="set-row" href="/privacidad.html" target="_blank" rel="noreferrer">
          <span className="set-row-txt"><b>Política de privacidad</b></span><ChevronRight className="set-chev" aria-hidden="true" />
        </a></li>
      </ul>
      <div className="panel"><OtherApps /></div>
    </>
  )
}
