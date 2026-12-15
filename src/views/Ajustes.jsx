import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronRight, LogOut, Plus, Tags, Wallet } from 'lucide-react'
import MonthHead from '../components/MonthHead'
import { Avatar, Empty, Seg, Tabs } from '../components/ui'
import { fmt, fmtSigned, monthName, thisMonth, ld, sv } from '../finance'
import OtherApps from '../components/OtherApps'

export default function Ajustes({ user, onSignOut, cats, tx, accounts = [], balances = {}, onNewAccount, onEditAccount, onNew, onEdit }) {
  const [view, setViewState] = useState(() => ld('mf_ajustes_view', 'cuentas'))
  const setView = v => { setViewState(v); sv('mf_ajustes_view', v) }
  const [type, setType] = useState('expense')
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

  return (
    <div className="view">
      <MonthHead title="Ajustes" sub="Tu cuenta, dónde está tu dinero y tus categorías." />

      <div className="settings">
        <section className="panel account rise" style={{ '--i': 1 }} aria-label="Tu cuenta">
          <Avatar user={user} size={64} />
          <span className="account-id">
            <b>{user.name || 'Tu cuenta'}</b>
            <span className="muted">{user.email}</span>
          </span>
          <button className="btn btn-ghost account-out" onClick={onSignOut}><LogOut aria-hidden="true" />Cerrar sesión</button>
          <span className="muted account-links">
            <a href="/terminos.html" target="_blank" rel="noreferrer">Términos</a> · <a href="/privacidad.html" target="_blank" rel="noreferrer">Privacidad</a>
          </span>
          <OtherApps />
        </section>

        <div className="settings-col rise" style={{ '--i': 2 }}>
          <Tabs label="Ajustes" value={view} onChange={setView}
            options={[{ value: 'cuentas', label: 'Cuentas', Icon: Wallet }, { value: 'categorias', label: 'Categorías', Icon: Tags }]} />

          {view === 'cuentas' ? (
            /* Cuentas: opcionales. Sin ellas la app funciona exactamente igual. */
            <section role="tabpanel" aria-label="Cuentas">
              {accounts.length === 0 ? (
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
              ) : (
                <>
                  <div className="section-h">
                    <p className="acc-total">Tienes <b className="num">{fmtSigned(Object.values(balances).reduce((a, v) => a + v, 0))}</b> en total</p>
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
                        <span className="accrow-name"><b>Sin cuenta</b><small>Movimientos sin asignar · ábrelos y elige una cuenta</small></span>
                        <b className="num">{fmtSigned(balances[''])}</b>
                      </li>
                    )}
                  </ul>
                </>
              )}
            </section>
          ) : (
            <section role="tabpanel" aria-label="Categorías">
              <div className="section-h">
                <Seg label="Tipo de categoría" value={type} onChange={setType} options={[{ value: 'expense', label: 'De gasto', cls: 'exp', Icon: ArrowDownRight }, { value: 'income', label: 'De ingreso', cls: 'inc', Icon: ArrowUpRight }]} />
                <span className="spacer" />
                <button className="btn btn-brass btn-sm" onClick={() => onNew(type)} aria-label="Nueva categoría" title="Nueva categoría"><Plus aria-hidden="true" /><span className="hide-m">Nueva</span></button>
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
          )}
        </div>
      </div>
    </div>
  )
}
