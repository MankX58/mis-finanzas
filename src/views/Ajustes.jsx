import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronRight, Download, FileJson, LogOut, Plus, ShieldCheck, Tags, Trash2, Wallet } from 'lucide-react'
import MonthHead from '../components/MonthHead'
import { Avatar, Empty, Seg, Tabs } from '../components/ui'
import { fmt, fmtSigned, monthName, thisMonth, dayShort, ld, sv, totalOf } from '../finance'
import OtherApps from '../components/OtherApps'

// En modo discreto tampoco se ve el correo completo (una captura de pantalla no lo deja ver).
const maskEmail = e => (e || '').replace(/^(.).*(@.*)$/, '$1•••$2')

export default function Ajustes({ user, onSignOut, onDeleteAccount, cats, tx, accounts = [], balances = {}, hidden, onToggleHidden, settings, onSettings, free, onExportAll, onExport,
  onNewAccount, onEditAccount, onNew, onEdit }) {
  const [view, setViewState] = useState(() => ld('mf_ajustes_view', 'cuentas'))
  const setView = v => { setViewState(v); sv('mf_ajustes_view', v) }
  const [type, setType] = useState('expense')
  const [out, setOut] = useState('')   // '' · 'busy' · 'pending' (quedaron cambios sin subir)
  const month = thisMonth()
  const stats = useMemo(() => {
    const s = {}
    for (const t of tx) {
      const k = t.type + ':' + t.category
      const r = (s[k] ||= { n: 0, mes: 0 })
      r.n++
      if (t.date.startsWith(month)) r.mes += t.amount
    }
    return s
  }, [tx, month])
  const list = cats[type] || []
  const signOut = async keep => {
    setOut('busy')
    if (await onSignOut(keep) === 'pending') setOut('pending')
  }

  return (
    <div className="view">
      <MonthHead title="Ajustes" sub="Tu cuenta, dónde está tu dinero, tus categorías y tu privacidad." />

      <div className="settings">
        <section className="panel account rise" style={{ '--i': 1 }} aria-label="Tu cuenta">
          <Avatar user={user} size={64} />
          <span className="account-id">
            <b>{user.name || 'Tu cuenta'}</b>
            <span className="muted">{hidden ? maskEmail(user.email) : user.email}</span>
          </span>
          {out === 'pending' ? (
            <div className="out-ask" role="alertdialog" aria-label="Cambios sin guardar">
              <p>Hay cambios que todavía no se subieron a la nube (parece que no hay internet). ¿Qué hacemos con ellos en este dispositivo?</p>
              <button className="btn btn-brass btn-sm" onClick={() => signOut(true)}>Guardarlos para la próxima</button>
              <button className="btn btn-danger btn-sm" onClick={() => signOut(false)}>Borrarlos y salir</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setOut('')}>Seguir aquí</button>
            </div>
          ) : (
            <button className="btn btn-ghost account-out" onClick={() => signOut()} disabled={out === 'busy'}><LogOut aria-hidden="true" />{out === 'busy' ? 'Cerrando…' : 'Cerrar sesión'}</button>
          )}
          <span className="muted account-links">
            <a href="/terminos.html" target="_blank" rel="noreferrer">Términos</a><a href="/privacidad.html" target="_blank" rel="noreferrer">Privacidad</a>
          </span>
          <OtherApps />
        </section>

        <div className="settings-col rise" style={{ '--i': 2 }}>
          <Tabs label="Ajustes" value={view} onChange={setView}
            options={[{ value: 'cuentas', label: 'Cuentas', Icon: Wallet }, { value: 'categorias', label: 'Categorías', Icon: Tags }, { value: 'privacidad', label: 'Privacidad', Icon: ShieldCheck }]} />

          {view === 'cuentas' ? (
            /* Cuentas: opcionales. Sin ellas la app funciona exactamente igual. */
            <section role="tabpanel" aria-label="Cuentas">
              {accounts.length === 0 ? (
                <div className="panel acc-intro">
                  <span className="acc-intro-ico" aria-hidden="true"><Wallet /></span>
                  <div>
                    <h2>¿Tu dinero está en varios lados?</h2>
                    <p className="muted">Crea una cuenta para el efectivo y otra para cada banco o billetera (Nequi, Daviplata…). Así sabes cuánto tienes en cada una. Es opcional.</p>
                    <ol className="steps">
                      <li><b>Crea tus cuentas</b> con lo que tienes hoy en cada una.</li>
                      <li><b>Al anotar</b> un gasto o ingreso, elige de qué cuenta sale o a cuál entra.</li>
                      <li><b>Usa «Mover»</b> cuando pases plata de una a otra, como al sacar del cajero.</li>
                    </ol>
                    <button className="btn btn-brass" onClick={onNewAccount}><Plus aria-hidden="true" />Crear mi primera cuenta</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="section-h">
                    <p className="acc-total">Tienes <b className="num">{fmtSigned(totalOf(balances))}</b> en total</p>
                    <span className="spacer" />
                    <button className="btn btn-brass btn-sm" onClick={onNewAccount}><Plus aria-hidden="true" />Nueva cuenta</button>
                  </div>
                  <ul className="acclist">
                    {accounts.map(a => (
                      <li key={a.id}>
                        <button type="button" className="accrow" onClick={() => onEditAccount(a)} aria-label={`${a.name}, saldo ${fmtSigned(balances[a.id] || 0)}. Editar`}>
                          <i className="dot" style={{ background: a.color }} aria-hidden="true" />
                          <span className="accrow-name"><b>{a.name}</b><small>Empezó con {fmt(a.initial || 0)}</small></span>
                          <b className={`num ${(balances[a.id] || 0) < 0 ? 'neg' : ''}`}>{fmtSigned(balances[a.id] || 0)}</b>
                          <ChevronRight className="accrow-edit" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                    {balances[''] !== 0 && (
                      <li className="accrow none">
                        <i className="dot" style={{ background: 'var(--line-2)' }} aria-hidden="true" />
                        <span className="accrow-name"><b>Sin cuenta</b><small>Movimientos sin asignar: ábrelos y elige una cuenta</small></span>
                        <b className="num">{fmtSigned(balances[''])}</b>
                      </li>
                    )}
                  </ul>
                </>
              )}
            </section>
          ) : view === 'categorias' ? (
            <section role="tabpanel" aria-label="Categorías">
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
                <ul className="catgrid">
                  {list.map((c, i) => {
                    const st = stats[type + ':' + c.id] || { n: 0, mes: 0 }
                    return (
                      <li key={c.id} className="rise" style={{ '--i': i * .3 }}>
                        <button type="button" className="catcard" onClick={() => onEdit(type, c)} aria-label={`${c.name}: ${st.n} movimiento${st.n !== 1 ? 's' : ''}, ${fmt(st.mes)} este mes. Editar`}>
                          <span className="catcard-dot" style={{ background: c.color }} aria-hidden="true" />
                          <span className="catcard-name"><b>{c.name}</b><small>{st.n ? `${st.n} movimiento${st.n !== 1 ? 's' : ''}` : 'Sin movimientos'}</small></span>
                          <span className={`num catcard-amt ${st.mes > 0 ? '' : 'zero'}`}>{fmt(st.mes)}</span>
                          <ChevronRight className="catcard-chev" aria-hidden="true" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
                </>
              )}
            </section>
          ) : (
            <Privacy hidden={hidden} onToggleHidden={onToggleHidden} settings={settings} onSettings={onSettings} free={free}
              onExportAll={onExportAll} onExport={onExport} onDeleteAccount={onDeleteAccount} />
          )}
        </div>
      </div>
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

const PAY_SOURCE = { auto: 'según tus ingresos de los últimos meses', manual: 'según lo que pusiste aquí', month: 'el fin de mes, porque aún no vemos un ingreso que se repita' }

function Privacy({ hidden, onToggleHidden, settings, onSettings, free, onExportAll, onExport, onDeleteAccount }) {
  const [byDefault, setByDefault] = useState(() => ld('mf_discreet_default', false))
  const [onLeave, setOnLeave] = useState(() => ld('mf_discreet_on_leave', false))
  const pay = settings.pay || { mode: 'auto' }
  const [day, setDay] = useState(String(pay.day || ''))
  const [del, setDel] = useState(null)   // null · { text, busy, err }
  const setPay = p => onSettings({ pay: p })
  const saveDay = v => {
    setDay(v)
    const n = Number(v)
    if (n >= 1 && n <= 31) setPay({ mode: 'day', day: n })
  }
  const remove = async () => {
    setDel(d => ({ ...d, busy: true, err: '' }))
    try { await onDeleteAccount() } catch {
      setDel(d => ({ ...d, busy: false, err: 'No se pudo borrar. Revisa tu conexión e inténtalo otra vez; no se borró nada.' }))
    }
  }
  return (
    <section role="tabpanel" aria-label="Privacidad" className="privacy">
      <div className="panel">
        <h2 className="set-h">Modo discreto</h2>
        <p className="muted set-p">Cambia todas las cifras por <span className="num">$ •••••</span>, para abrir la app frente a otros o en una captura de pantalla. Atajo en el PC: tecla H.</p>
        <div className="set-list">
          <Switch on={hidden} onToggle={onToggleHidden} title="Ocultar las cifras ahora" sub="También lo cambias con el ojo de arriba." />
          <Switch on={byDefault} onToggle={() => { sv('mf_discreet_default', !byDefault); setByDefault(!byDefault) }}
            title="Abrir siempre con las cifras ocultas" sub="Solo en este dispositivo." />
          <Switch on={onLeave} onToggle={() => { sv('mf_discreet_on_leave', !onLeave); setOnLeave(!onLeave) }}
            title="Ocultarlas al salir de la app" sub="Si cambias de app o bloqueas la pantalla, al volver están ocultas." />
        </div>
      </div>

      <div className="panel">
        <h2 className="set-h">Cuándo te entra la plata</h2>
        <p className="muted set-p">Con esto la app reparte lo que tienes libre entre los días que faltan para tu próximo ingreso.</p>
        <Seg full label="Día de pago" value={pay.mode === 'day' || pay.mode === 'quincena' ? pay.mode : 'auto'}
          onChange={m => (m === 'day' ? (Number(day) ? setPay({ mode: 'day', day: Number(day) }) : setPay({ mode: 'day', day: 30 }) || setDay('30')) : setPay({ mode: m }))}
          options={[{ value: 'auto', label: 'Automático' }, { value: 'day', label: 'Un día fijo' }, { value: 'quincena', label: 'Quincenal' }]} />
        {pay.mode === 'day' && (
          <label className="field pay-day"><span className="lbl">Día del mes</span>
            <input className="input num" inputMode="numeric" value={day} onChange={e => saveDay(e.target.value.replace(/\D/g, '').slice(0, 2))} aria-describedby="pay-hint" /></label>
        )}
        <p className="hint" id="pay-hint">Próximo ingreso: <b>{dayShort(free.next)}</b>, {pay.mode === 'quincena' ? 'los días 15 y último de cada mes' : PAY_SOURCE[free.source]}.</p>
      </div>

      <div className="panel">
        <h2 className="set-h">Tus datos</h2>
        <p className="muted set-p">Son tuyos. Llévatelos cuando quieras: el archivo completo sirve de copia de seguridad.</p>
        <div className="set-actions">
          <button className="btn btn-ghost" onClick={onExportAll}><FileJson aria-hidden="true" />Descargar todos mis datos</button>
          <button className="btn btn-ghost" onClick={onExport}><Download aria-hidden="true" />Movimientos en Excel</button>
        </div>
      </div>

      <div className="panel danger-zone">
        <h2 className="set-h">Borrar mis datos y mi cuenta</h2>
        <p className="muted set-p">Se borran de la nube tus movimientos, tarjeta, presupuestos, metas y deudas, y tu cuenta de acceso. No se puede deshacer: si quieres una copia, descárgala antes.</p>
        {!del ? (
          <button className="btn btn-danger" onClick={() => setDel({ text: '', busy: false, err: '' })}><Trash2 aria-hidden="true" />Borrar mis datos y mi cuenta</button>
        ) : (
          <form onSubmit={e => { e.preventDefault(); if (del.text.trim().toUpperCase() === 'BORRAR') remove() }}>
            <label className="field"><span className="lbl">Para confirmar, escribe BORRAR</span>
              <input className="input" value={del.text} onChange={e => setDel(d => ({ ...d, text: e.target.value }))} autoComplete="off" autoCapitalize="characters" autoFocus /></label>
            {del.err && <p className="err" role="alert">{del.err}</p>}
            <div className="actions">
              <button type="button" className="btn btn-ghost" onClick={() => setDel(null)} disabled={del.busy}>Cancelar</button>
              <button className="btn btn-danger" disabled={del.busy || del.text.trim().toUpperCase() !== 'BORRAR'}>{del.busy ? 'Borrando…' : 'Borrar todo'}</button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
