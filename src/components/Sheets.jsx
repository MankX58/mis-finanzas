import { useMemo, useState } from 'react'
import { CircleAlert, Trash2, Users, ArrowRight, ArrowDownRight, ArrowUpRight, ArrowLeftRight, CalendarDays, CreditCard, Download, Minus, Pencil, Plus } from 'lucide-react'
import { Sheet, MoneyInput, Seg } from './ui'
import { CARD_CAT, SWATCHES, CARD_COLORS, ACCOUNT_COLORS, fmt, today, addDays, cycleOf, payDateOf, dayShort, relDays, diffDays, personKey, debtStatus, goalPlan, thisMonth, shiftMonth } from '../finance'

const Err = ({ children }) => children ? <p className="err" role="alert"><CircleAlert size={15} />{children}</p> : null

function CatPicker({ options, value, onChange }) {
  return (
    <div className="catpick" role="group" aria-label="Categoría">
      {options.map(c => (
        <button key={c.id} type="button" className="chip" aria-pressed={value === c.id} onClick={() => onChange(c.id)}>
          <i className="dot" style={{ background: c.color }} />{c.name}
        </button>
      ))}
    </div>
  )
}

/** Chips de cuentas (efectivo, bancos…). */
function AccountPicker({ accounts, value, onChange, label }) {
  return (
    <div className="catpick" role="group" aria-label={label}>
      {accounts.map(a => (
        <button key={a.id} type="button" className="chip" aria-pressed={value === a.id} onClick={() => onChange(a.id)}>
          <i className="dot" style={{ background: a.color }} />{a.name}
        </button>
      ))}
    </div>
  )
}

// La última cuenta usada se propone en el siguiente movimiento (casi siempre se repite).
const LAST_ACCOUNT = 'mf_last_account'
export const lastAccount = accounts => {
  try { const v = localStorage.getItem(LAST_ACCOUNT); if (accounts.some(a => a.id === v)) return v } catch { /* sin storage */ }
  return accounts[0]?.id || ''
}
const rememberAccount = id => { try { if (id) localStorage.setItem(LAST_ACCOUNT, id) } catch { /* sin storage */ } }
// Lo mismo con la categoría, por tipo (gasto, ingreso, tarjeta): casi siempre es la de la vez pasada.
const lastCat = (kind, list = []) => { try { const v = localStorage.getItem('mf_last_cat_' + kind); if (list.some(c => c.id === v)) return v } catch { /* sin storage */ } return list[0]?.id || '' }
const rememberCat = (kind, id) => { try { if (id) localStorage.setItem('mf_last_cat_' + kind, id) } catch { /* sin storage */ } }

/** Cuánto te quedaría libre por día después de anotar esto (`delta` resta si es gasto tuyo, suma si es ingreso). */
function AfterLine({ free, delta }) {
  if (!free || !delta) return null
  const left = free.free + delta, perDay = Math.floor(left / free.days)   // igual que en Inicio: hacia abajo, nunca se pasa
  return <p className="hint after-line" aria-live="polite">{left >= 0
    ? <>Te quedarían <b className="num">{fmt(perDay)}</b> al día hasta el {dayShort(free.next)}.</>
    : <>Con esto te pasas de lo que tienes libre hasta el {dayShort(free.next)}.</>}</p>
}

// Al editar, «Eliminar» reemplaza a «Cancelar» (la X de arriba ya cierra). Borrar siempre deja «Deshacer».
const Actions = ({ onCancel, onDelete, label = 'Guardar' }) => (
  <div className="actions">
    {onDelete
      ? <button type="button" className="btn btn-danger" onClick={onDelete}><Trash2 aria-hidden="true" />Eliminar</button>
      : <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>}
    <button type="submit" className="btn btn-brass">{label}</button>
  </div>
)

/** Fecha en un toque: Hoy / Ayer, o el calendario solo si hace falta. */
function DateField({ id, value, onChange, label = '¿Cuándo fue?' }) {
  const t = today(), y = addDays(t, -1)
  const [pick, setPick] = useState(value !== t && value !== y)
  return (
    <div className="field">
      <span className="lbl" id={id + '-l'}>{label}</span>
      <div className="catpick" role="group" aria-labelledby={id + '-l'}>
        <button type="button" className="chip" aria-pressed={!pick && value === t} onClick={() => { setPick(false); onChange(t) }}>Hoy</button>
        <button type="button" className="chip" aria-pressed={!pick && value === y} onClick={() => { setPick(false); onChange(y) }}>Ayer</button>
        <button type="button" className="chip" aria-pressed={pick} onClick={() => setPick(true)}><CalendarDays aria-hidden="true" />Otra fecha</button>
      </div>
      {pick && <input id={id} className="input" type="date" value={value} max="2100-12-31" onChange={e => onChange(e.target.value)} aria-label="Fecha" />}
    </div>
  )
}

/** «Es de otra persona»: interruptor y nombre. La misma casilla busca entre las personas conocidas: sin escribir se ven
 *  las que usaste hace poco (con 15 personas no hay que deslizar una tira larga); al escribir, solo las que coinciden. */
const RECENT = 6
const fold = w => personKey(w).normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // «José» lo encuentra «jose»

function WhoField({ id, on, onToggle, who, setWho, people, title, sub, label }) {
  const [all, setAll] = useState(false)
  const recent = useMemo(() => [...people].sort((a, b) => last(b).localeCompare(last(a))), [people])
  const q = fold(who)
  const exact = people.some(p => p.key === personKey(who))
  const matches = q && !exact ? recent.filter(p => fold(p.name).includes(q)) : recent
  const shown = q && !exact ? matches : all ? recent : recent.slice(0, RECENT)
  return (
    <>
      <div className="field">
        <button type="button" className="switch" aria-pressed={on} onClick={onToggle}>
          <span className="knob" aria-hidden="true" />
          <span><b>{title}</b><small>{sub}</small></span>
        </button>
      </div>
      {on && (
        <div className="field">
          <label htmlFor={id}>{label}</label>
          <input id={id} className="input" placeholder={people.length ? 'Busca o escribe un nombre' : 'Ej: Mamá'} value={who}
            onChange={e => setWho(e.target.value)} autoComplete="off" enterKeyHint="done" aria-describedby={`${id}-hint`} />
          {people.length > 0 && (
            <div className="chips wrap" role="group" aria-label={q && !exact ? 'Personas que coinciden' : 'Personas recientes'}>
              {shown.map(p => <button key={p.key} type="button" className="chip" aria-pressed={personKey(who) === p.key} onClick={() => setWho(p.name)}><Users aria-hidden="true" />{p.name}</button>)}
              {!q && !all && people.length > RECENT && <button type="button" className="chip chip-more" onClick={() => setAll(true)}>Ver todas ({people.length})</button>}
            </div>
          )}
          <p className="who-hint" id={`${id}-hint`} aria-live="polite">{q && !exact && !matches.length ? `«${who.trim()}» se agregará como persona nueva.` : ''}</p>
        </div>
      )}
    </>
  )
}
const last = p => p.items.reduce((m, t) => (t.date > m ? t.date : m), '')

// ─── REGISTRAR: gasto, ingreso, compra con tarjeta o mover entre cuentas ───────
// Un solo botón «Registrar» (abajo al centro en el celular, arriba en la barra del PC) abre siempre esta hoja.
// `kind` elige el tipo de entrada (en Tarjeta empieza en «Tarjeta»); se cambia con un toque y el monto se conserva.
export function TxSheet({ open, onClose, tx, transfer, kind, card, free, cats, accounts = [], people = [], onSave, onDelete, onSaveTransfer, onDeleteTransfer, onSaveCard }) {
  const title = transfer ? 'Editar movimiento entre cuentas' : tx?.debt ? (tx.type === 'income' ? 'Editar préstamo recibido' : 'Editar abono') : tx ? 'Editar movimiento' : 'Registrar'
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Registrar tx={tx} transfer={transfer} kind={kind} card={card} free={free} cats={cats} accounts={accounts} people={people} onClose={onClose}
        onSave={onSave} onDelete={onDelete} onSaveTransfer={onSaveTransfer} onDeleteTransfer={onDeleteTransfer} onSaveCard={onSaveCard} />
    </Sheet>
  )
}
function Registrar({ kind, card, onSaveCard, ...p }) {
  const fresh = !p.tx && !p.transfer
  const [type, setType] = useState(fresh && kind === 'card' && card ? 'card' : 'expense')
  const [amount, setAmount] = useState('')
  const types = fresh ? typeOptions(card, p.accounts) : null
  const pick = t => setType(t)
  return type === 'card'
    ? <CardTxForm card={card} cats={p.cats} people={p.people} free={p.free} onClose={p.onClose} onSave={onSaveCard} amount0={amount} onAmount={setAmount}
        typeSeg={<div className="field"><Seg full label="¿Qué vas a anotar?" value="card" onChange={pick} options={types} /></div>} />
    : <TxForm key={type} {...p} type0={fresh ? type : undefined} amount0={amount} onAmount={setAmount} types={types} onType={pick} />
}
const typeOptions = (card, accounts) => [
  { value: 'expense', label: 'Gasto', cls: 'exp', Icon: ArrowDownRight },
  { value: 'income', label: 'Ingreso', cls: 'inc', Icon: ArrowUpRight },
  ...(card ? [{ value: 'card', label: 'Tarjeta', cls: 'card', Icon: CreditCard }] : []),
  ...(accounts.length >= 2 ? [{ value: 'transfer', label: 'Mover', Icon: ArrowLeftRight }] : []),
]
function TxForm({ tx, transfer, cats, accounts, people, free, onClose, onSave, onDelete, onSaveTransfer, onDeleteTransfer, type0, amount0 = '', onAmount, types, onType }) {
  const hasAcc = accounts.length > 0
  const isDebt = !!tx?.debt                                        // abono o préstamo: sin tipo, categoría ni persona que elegir
  const [type] = useState(transfer ? 'transfer' : tx?.type || type0 || 'expense')
  const [account, setAccount] = useState(tx ? tx.account || '' : lastAccount(accounts))
  const [from, setFrom] = useState(transfer?.from || accounts[0]?.id || '')
  const [to, setTo] = useState(transfer?.to || accounts[1]?.id || '')
  const src = transfer || tx
  const [amount, setAmountState] = useState(src ? String(src.amount) : amount0)
  const setAmount = v => { setAmountState(v); onAmount?.(v) }
  const [cat, setCat] = useState(tx?.category || lastCat(type, cats[type]))
  const [note, setNote] = useState(src?.note || '')
  const [date, setDate] = useState(src?.date || today())
  const [lend, setLend] = useState(!!tx?.who)
  const [who, setWho] = useState(tx?.who || '')
  const [err, setErr] = useState('')
  const isTransfer = type === 'transfer'
  const changeType = t => onType(t)   // cada tipo arranca su propio formulario (con su última categoría), con el mismo monto
  const submit = e => {
    e.preventDefault()
    if (!Number(amount)) return setErr('Escribe un monto mayor que cero.')
    if (isTransfer) {
      if (!from || !to) return setErr('Elige de qué cuenta sale y a cuál llega.')
      if (from === to) return setErr('La cuenta de origen y la de destino deben ser distintas.')
      return onSaveTransfer({ id: transfer?.id, from, to, amount: Number(amount), note: note.trim(), date: date || today() })
    }
    if (!cat) return setErr('Crea una categoría primero.')
    const w = type === 'expense' && lend ? who.trim() : ''
    if (type === 'expense' && lend && !w) return setErr('Indica quién te lo debe.')
    const kept = !!w && !!tx?.settled && personKey(tx.who) === personKey(w)   // cambiar de persona lo deja pendiente otra vez
    rememberAccount(account)
    rememberCat(type, cat)
    onSave({ id: tx?.id, type, amount: Number(amount), category: cat, note: note.trim(), date: date || today(), account: account || undefined,
      who: w || undefined, settled: kept || undefined, settledOn: kept ? tx.settledOn : undefined })
  }
  const saveLabel = tx || transfer ? 'Guardar cambios' : isTransfer ? 'Mover dinero' : type === 'income' ? 'Guardar ingreso' : 'Guardar gasto'
  const nameOf = id => accounts.find(a => a.id === id)?.name || '…'
  const n = Number(amount) || 0
  const delta = tx || isTransfer || isDebt ? 0 : type === 'income' ? n : lend ? 0 : -n
  return (
    <form onSubmit={submit}>
      {types && <div className="field"><Seg full label="¿Qué vas a anotar?" value={type} onChange={changeType} options={types} /></div>}
      {isDebt && <p className="hint">{type === 'income' ? 'Plata de un préstamo: suma a tu saldo, pero no cuenta como ingreso.' : 'Abono a una deuda: sale de tu saldo, pero no cuenta como gasto.'}</p>}
      {isTransfer && <p className="hint">Pasar plata de una cuenta a otra (por ejemplo, sacar efectivo del banco) no es gasto ni ingreso: solo cambia dónde está.</p>}
      <div className="field"><label htmlFor="tx-amt">¿Cuánto?</label><MoneyInput id="tx-amt" autoFocus value={amount} onChange={v => { setAmount(v); setErr('') }} />
        <AfterLine free={free} delta={delta} /></div>
      {isTransfer ? (
        <>
          <div className="field"><span className="lbl">Sale de</span><AccountPicker label="Cuenta de origen" accounts={accounts} value={from} onChange={v => { setFrom(v); setErr('') }} /></div>
          <div className="field"><span className="lbl">Llega a</span><AccountPicker label="Cuenta de destino" accounts={accounts} value={to} onChange={v => { setTo(v); setErr('') }} /></div>
          {from && to && from !== to && Number(amount) > 0 && <p className="hint"><b>{nameOf(from)}</b> <ArrowRight size={14} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> <b>{nameOf(to)}</b> · {fmt(Number(amount))}</p>}
        </>
      ) : (
        <>
          {!isDebt && <div className="field"><span className="lbl">{type === 'income' ? '¿De dónde vino?' : '¿En qué se fue?'}</span><CatPicker options={type === 'expense' && tx?.cut ? [CARD_CAT, ...(cats.expense || [])] : cats[type] || []} value={cat} onChange={setCat} /></div>}
          {hasAcc && <div className="field"><span className="lbl">{type === 'income' ? '¿A qué cuenta entra?' : '¿De qué cuenta sale?'}</span>
            <AccountPicker label="Cuenta" accounts={accounts} value={account} onChange={setAccount} /></div>}
        </>
      )}
      <DateField id="tx-date" value={date} onChange={setDate} />
      <div className="field"><label htmlFor="tx-note">Descripción <span className="muted">(opcional)</span></label><input id="tx-note" className="input" placeholder={isTransfer ? 'Ej: retiro en el cajero' : type === 'income' ? 'Ej: pago de la quincena' : 'Ej: almuerzo con el equipo'} value={note} onChange={e => setNote(e.target.value)} /></div>
      {type === 'expense' && !isDebt && (
        <WhoField id="tx-who" on={lend} onToggle={() => { setLend(v => !v); setErr('') }} who={who} setWho={v => { setWho(v); setErr('') }} people={people}
          title="Lo pagué por otra persona" sub="Sale de tu saldo, pero no cuenta como gasto tuyo. Cuando te pague, vuelve a tu saldo." label="¿Quién te lo debe?" />
      )}
      <Err>{err}</Err>
      <Actions onCancel={onClose} label={saveLabel} onDelete={transfer ? () => onDeleteTransfer(transfer.id) : tx ? () => onDelete(tx.id) : null} />
    </form>
  )
}

// ─── CUENTA (efectivo, banco…) ───────────────────────────────────────────────
export function AccountSheet({ open, onClose, account, unassigned, onSave, onDelete }) {
  return (
    <Sheet open={open} onClose={onClose} title={account ? 'Editar cuenta' : 'Nueva cuenta'}>
      <AccountForm account={account} unassigned={unassigned} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    </Sheet>
  )
}
function AccountForm({ account, unassigned, onClose, onSave, onDelete }) {
  const [name, setName] = useState(account?.name || '')
  const [color, setColor] = useState(account?.color || ACCOUNT_COLORS[0])
  const [initial, setInitial] = useState(account?.initial ? String(account.initial) : '')
  const [assign, setAssign] = useState(!account && unassigned > 0)
  const [err, setErr] = useState('')
  const submit = e => {
    e.preventDefault()
    if (!name.trim()) return setErr('Ponle un nombre, por ejemplo «Efectivo» o el nombre de tu banco.')
    onSave({ id: account?.id, name: name.trim(), color, initial: Number(initial) || 0, assign: !account && assign })
  }
  return (
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="a-name">Nombre de la cuenta</label>
        <input id="a-name" className="input" data-af placeholder="Ej: Efectivo, Bancolombia, Nequi" value={name} onChange={e => { setName(e.target.value); setErr('') }} /></div>
      <div className="field"><label htmlFor="a-ini">¿Cuánto hay hoy en esta cuenta?</label><MoneyInput id="a-ini" value={initial} onChange={setInitial} />
        <p className="hint">Así el saldo de la app coincide con el real. Puedes dejarlo en 0.</p></div>
      <div className="field"><span className="lbl">Color</span>
        <div className="swatches">
          {ACCOUNT_COLORS.map(c => <button key={c} type="button" className="swatch" aria-pressed={c === color} aria-label={`Color ${c}`} style={{ background: c }} onClick={() => setColor(c)} />)}
        </div>
      </div>
      {!account && unassigned > 0 && (
        <div className="field">
          <button type="button" className="switch" aria-pressed={assign} onClick={() => setAssign(a => !a)}>
            <span className="knob" aria-hidden="true" />
            <span><b>Pasar mis {unassigned} movimiento{unassigned !== 1 ? 's' : ''} actuales a esta cuenta</b>
              <small className="muted">Útil si hasta ahora todo salía de aquí. Si no, quedan como «Sin cuenta» y puedes asignarlos después.</small></span>
          </button>
        </div>
      )}
      <Err>{err}</Err>
      <Actions onCancel={onClose} onDelete={account ? () => onDelete(account.id) : null} label={account ? 'Guardar' : 'Crear cuenta'} />
    </form>
  )
}

// ─── PRESUPUESTO ─────────────────────────────────────────────────────────────
export function BudgetSheet({ open, onClose, budget, cats, onSave, onDelete }) {
  return (
    <Sheet open={open} onClose={onClose} title={budget ? 'Editar presupuesto' : 'Nuevo presupuesto'}>
      <BudgetForm budget={budget} cats={cats} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    </Sheet>
  )
}
function BudgetForm({ budget, cats, onClose, onSave, onDelete }) {
  const [cat, setCat] = useState(budget?.category || cats.expense[0]?.id || '')
  const [amount, setAmount] = useState(budget ? String(budget.amount) : '')
  const [err, setErr] = useState('')
  const submit = e => {
    e.preventDefault()
    if (!Number(amount)) return setErr('Escribe un límite mayor que cero.')
    onSave({ category: cat, amount: Number(amount) })
  }
  return (
    <form onSubmit={submit}>
      <div className="field"><span className="lbl">¿Para qué categoría?</span>
        {budget ? <div className="chip" aria-pressed="true" style={{ alignSelf: 'flex-start' }}><i className="dot" style={{ background: cats.expense.find(c => c.id === cat)?.color }} />{cats.expense.find(c => c.id === cat)?.name || cat}</div>
          : <CatPicker options={cats.expense} value={cat} onChange={setCat} />}
      </div>
      <div className="field"><label htmlFor="b-amt">¿Cuánto es lo máximo al mes?</label><MoneyInput id="b-amt" autoFocus value={amount} onChange={v => { setAmount(v); setErr('') }} /></div>
      <Err>{err}</Err>
      <Actions onCancel={onClose} onDelete={budget ? () => onDelete(budget.id) : null} label={budget ? 'Guardar cambios' : 'Crear presupuesto'} />
    </form>
  )
}

// ─── CATEGORÍA ───────────────────────────────────────────────────────────────
export function CatSheet({ open, onClose, initialType, cat, onSave, onDelete }) {
  return (
    <Sheet open={open} onClose={onClose} title={cat ? 'Editar categoría' : 'Nueva categoría'}>
      <CatForm initialType={initialType} cat={cat} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    </Sheet>
  )
}
function CatForm({ initialType, cat, onClose, onSave, onDelete }) {
  const [type, setType] = useState(initialType || 'expense')
  const [name, setName] = useState(cat?.name || '')
  const [color, setColor] = useState(cat?.color || '#82b4f5')
  const [err, setErr] = useState('')
  const submit = e => {
    e.preventDefault()
    if (!name.trim()) return setErr('Ponle un nombre a la categoría.')
    onSave({ id: cat?.id, type, name: name.trim(), color })
  }
  return (
    <form onSubmit={submit}>
      {!cat && <div className="field"><Seg full label="Tipo" value={type} onChange={setType} options={[{ value: 'expense', label: 'De gasto', cls: 'exp', Icon: ArrowDownRight }, { value: 'income', label: 'De ingreso', cls: 'inc', Icon: ArrowUpRight }]} /></div>}
      <div className="field"><label htmlFor="c-name">Nombre</label><input id="c-name" className="input" data-af placeholder="Ej: Suscripciones" value={name} onChange={e => { setName(e.target.value); setErr('') }} /></div>
      <div className="field"><span className="lbl">Color</span>
        <div className="swatches">
          {SWATCHES.map(c => <button key={c} type="button" className="swatch" aria-pressed={c.toLowerCase() === color.toLowerCase()} aria-label={`Color ${c}`} style={{ background: c }} onClick={() => setColor(c)} />)}
          <input type="color" value={color} onChange={e => setColor(e.target.value)} aria-label="Color personalizado" className="swatch-custom" />
        </div>
      </div>
      <Err>{err}</Err>
      <Actions onCancel={onClose} onDelete={cat ? () => onDelete(initialType, cat.id) : null} label={cat ? 'Guardar cambios' : 'Crear categoría'} />
    </form>
  )
}

// ─── TARJETA: CONFIGURACIÓN ──────────────────────────────────────────────────
export function CardSetupSheet({ open, onClose, card, onSave }) {
  return (
    <Sheet open={open} onClose={onClose} title={card ? 'Configurar tarjeta' : 'Configura tu tarjeta'}>
      <CardSetupForm card={card} onClose={onClose} onSave={onSave} />
    </Sheet>
  )
}
function CardSetupForm({ card, onClose, onSave }) {
  const [name, setName] = useState(card?.name || '')
  const [last4, setLast4] = useState(card?.last4 || '')
  const [cutDay, setCut] = useState(String(card?.cutDay || ''))
  const [payDay, setPay] = useState(String(card?.payDay || ''))
  const [limit, setLimit] = useState(card?.limit ? String(card.limit) : '')
  const [color, setColor] = useState(card?.color || CARD_COLORS[0])
  const [err, setErr] = useState('')
  const okDay = v => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 31
  const submit = e => {
    e.preventDefault()
    if (!okDay(cutDay)) return setErr('El día de corte debe ser un número entre 1 y 31.')
    if (!okDay(payDay)) return setErr('El día de pago debe ser un número entre 1 y 31.')
    onSave({ name: name.trim() || 'Mi tarjeta', last4: last4.slice(0, 4), cutDay: Number(cutDay), payDay: Number(payDay), limit: Number(limit) || 0, color })
  }
  const demo = okDay(cutDay) && okDay(payDay) ? (() => {
    const t = today()
    const cut = cycleOf(t, Number(cutDay))
    return `Una compra de hoy entra al ciclo que cierra el ${dayShort(cut)} y se paga el ${dayShort(payDateOf(cut, Number(payDay)))}.`
  })() : ''
  return (
    <form onSubmit={submit}>
      <div className="row2">
        <div className="field"><label htmlFor="k-name">Nombre</label><input id="k-name" className="input" data-af placeholder="Ej: Visa Oro" value={name} onChange={e => setName(e.target.value)} /></div>
        <div className="field"><label htmlFor="k-last">Últimos 4 (opcional)</label><input id="k-last" className="input num" inputMode="numeric" placeholder="1234" value={last4} onChange={e => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} /></div>
      </div>
      <div className="row2">
        <div className="field"><label htmlFor="k-cut">Día de corte</label><input id="k-cut" className="input num" inputMode="numeric" placeholder="15" value={cutDay} onChange={e => { setCut(e.target.value.replace(/\D/g, '').slice(0, 2)); setErr('') }} /></div>
        <div className="field"><label htmlFor="k-pay">Día de pago</label><input id="k-pay" className="input num" inputMode="numeric" placeholder="30" value={payDay} onChange={e => { setPay(e.target.value.replace(/\D/g, '').slice(0, 2)); setErr('') }} /></div>
      </div>
      <div className="field"><label htmlFor="k-lim">Cupo (opcional)</label><MoneyInput id="k-lim" value={limit} onChange={setLimit} /></div>
      <div className="field"><span className="lbl">Color de la tarjeta</span>
        <div className="swatches">
          {CARD_COLORS.map(c => <button key={c} type="button" className="swatch" aria-pressed={c.toLowerCase() === color.toLowerCase()} aria-label={`Color ${c}`} style={{ background: c }} onClick={() => setColor(c)} />)}
          <input type="color" value={color} onChange={e => setColor(e.target.value)} aria-label="Color personalizado" className="swatch-custom" />
        </div>
      </div>
      {demo && <p className="hint">{demo}</p>}
      <Err>{err}</Err>
      <Actions onCancel={onClose} label={card ? 'Guardar cambios' : 'Guardar tarjeta'} />
    </form>
  )
}

// ─── TARJETA: COMPRA ─────────────────────────────────────────────────────────
export function CardTxSheet({ open, onClose, tx, card, cats, people, free, onSave, onDelete }) {
  return (
    <Sheet open={open} onClose={onClose} title={tx ? 'Editar compra' : 'Registrar compra con tarjeta'}>
      <CardTxForm tx={tx} card={card} cats={cats} people={people} free={free} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    </Sheet>
  )
}
function CardTxForm({ tx, card, cats, people, free, onClose, onSave, onDelete, typeSeg, amount0 = '', onAmount }) {
  const [amount, setAmountState] = useState(tx ? String(tx.amount) : amount0)
  const setAmount = v => { setAmountState(v); onAmount?.(v) }
  const [cat, setCat] = useState(tx?.category || lastCat('card', cats.expense))
  const [note, setNote] = useState(tx?.note || '')
  const [date, setDate] = useState(tx?.date || today())
  const [ext, setExt] = useState(!!tx?.who)
  const [who, setWho] = useState(tx?.who || '')
  const [err, setErr] = useState('')
  const submit = e => {
    e.preventDefault()
    if (!Number(amount)) return setErr('Escribe un monto mayor que cero.')
    if (ext && !who.trim()) return setErr('Indica de quién es la compra.')
    rememberCat('card', cat)
    onSave({ id: tx?.id, amount: Number(amount), category: cat, note: note.trim(), date: date || today(),
      who: ext ? who.trim() : '', settled: ext ? !!tx?.settled && tx?.who?.trim().toLowerCase() === who.trim().toLowerCase() : false })
  }
  const cut = date ? cycleOf(date, card.cutDay) : null
  return (
    <form onSubmit={submit}>
      {typeSeg}
      <div className="field"><label htmlFor="ct-amt">¿Cuánto?</label><MoneyInput id="ct-amt" autoFocus value={amount} onChange={v => { setAmount(v); setErr('') }} />
        <AfterLine free={free} delta={tx || ext ? 0 : -(Number(amount) || 0)} /></div>

      <div className="field"><span className="lbl">¿En qué?</span><CatPicker options={cats.expense} value={cat} onChange={setCat} /></div>
      <DateField id="ct-date" label="¿Cuándo compraste?" value={date} onChange={setDate} />
      <div className="field"><label htmlFor="ct-note">Descripción <span className="muted">(opcional)</span></label><input id="ct-note" className="input" placeholder="Ej: zapatos de mamá" value={note} onChange={e => setNote(e.target.value)} /></div>
      {cut && <p className="hint">Entra al ciclo que cierra el {dayShort(cut)} · se paga el {dayShort(payDateOf(cut, card.payDay))} ({relDays(diffDays(today(), payDateOf(cut, card.payDay)))}).</p>}
      <WhoField id="ct-who" on={ext} onToggle={() => setExt(v => !v)} who={who} setWho={v => { setWho(v); setErr('') }} people={people}
        title="Es de otra persona" sub="No cuenta en tu deuda ni en tu mes; se anota aparte para cobrarla." label="¿De quién es?" />
      <Err>{err}</Err>
      <Actions onCancel={onClose} onDelete={tx ? () => onDelete(tx.id) : null} label={tx ? 'Guardar cambios' : 'Guardar compra'} />
    </form>
  )
}

// Las hojas de metas, deudas y exportar tienen dos caras: la acción del día (apartar, abonar) y, con «Editar», el formulario.
const Quick = ({ items, value, onPick }) => items.length > 0 && (
  <div className="chips" style={{ marginTop: 2 }}>
    {items.map(q => <button key={q.label} type="button" className="chip" aria-pressed={value === q.v} onClick={() => onPick(q.v)}>{q.label}<span className="num muted">{fmt(q.v)}</span></button>)}
  </div>
)

// ─── METAS DE AHORRO ─────────────────────────────────────────────────────────
const GOAL_IDEAS = ['Fondo de emergencia', 'SOAT', 'Viaje', 'Matrícula', 'Regalos de diciembre']

export function GoalSheet({ open, onClose, mode, goal, onMode, onSave, onMove, onDelete }) {
  const moving = mode === 'move' && goal
  return (
    <Sheet open={open} onClose={onClose} title={moving ? goal.name : goal ? 'Editar meta' : 'Nueva meta'}>
      {moving
        ? <GoalMoveForm key="move" goal={goal} onMove={onMove} onEdit={() => onMode('edit')} />
        : <GoalForm key="edit" goal={goal} onClose={onClose} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  )
}
function GoalMoveForm({ goal, onMove, onEdit }) {
  const p = goalPlan(goal)
  const [dir, setDir] = useState('in')
  const [amount, setAmount] = useState(p.perMonth ? String(Math.min(p.perMonth, p.left)) : '')
  const [err, setErr] = useState('')
  const n = Number(amount) || 0
  const after = dir === 'in' ? goal.saved + n : goal.saved - n
  const submit = e => {
    e.preventDefault()
    if (!n) return setErr('Escribe un monto mayor que cero.')
    if (dir === 'out' && n > goal.saved) return setErr(`Aquí solo tienes ${fmt(goal.saved)} apartados.`)
    onMove(goal, dir === 'in' ? n : -n)
  }
  const quick = dir === 'in'
    ? [p.perMonth && p.perMonth < p.left && { label: 'Lo de este mes', v: p.perMonth }, p.left > 0 && { label: 'Todo lo que falta', v: p.left }].filter(Boolean)
    : goal.saved > 0 ? [{ label: 'Todo', v: goal.saved }] : []
  return (
    <form onSubmit={submit}>
      <p className="hint">Llevas <b className="num">{fmt(goal.saved)}</b>{goal.target ? <> de <b className="num">{fmt(goal.target)}</b></> : ' apartados'}. La plata sigue en tus cuentas: aquí solo la apartas.</p>
      <div className="field"><Seg full label="¿Qué quieres hacer?" value={dir} onChange={v => { setDir(v); setAmount(''); setErr('') }}
        options={[{ value: 'in', label: 'Apartar', Icon: Plus }, { value: 'out', label: 'Sacar', Icon: Minus }]} /></div>
      <div className="field"><label htmlFor="g-amt">¿Cuánto?</label><MoneyInput id="g-amt" autoFocus value={amount} onChange={v => { setAmount(v); setErr('') }} />
        <Quick items={quick} value={n} onPick={v => { setAmount(String(v)); setErr('') }} /></div>
      {n > 0 && !err && <p className="hint">{dir === 'in' && goal.target && after >= goal.target ? 'Con esto la meta queda lista.' : `Te quedarán ${fmt(Math.max(after, 0))}${goal.target ? ` de ${fmt(goal.target)}` : ' apartados'}.`}</p>}
      <Err>{err}</Err>
      <div className="actions">
        <button type="button" className="btn btn-ghost" onClick={onEdit}><Pencil aria-hidden="true" />Editar</button>
        <button type="submit" className="btn btn-brass">{dir === 'in' ? 'Apartar' : 'Sacar'}</button>
      </div>
    </form>
  )
}
function GoalForm({ goal, onClose, onSave, onDelete }) {
  const [name, setName] = useState(goal?.name || '')
  const [target, setTarget] = useState(goal?.target ? String(goal.target) : '')
  const [by, setBy] = useState(goal?.by || '')
  const [saved, setSaved] = useState(goal?.saved ? String(goal.saved) : '')
  const [err, setErr] = useState('')
  const aim = Number(target) || 0
  const plan = aim && by ? goalPlan({ saved: Number(saved) || 0, target: aim, by, date: goal?.date || today() }) : null
  const submit = e => {
    e.preventDefault()
    if (!name.trim()) return setErr('Ponle un nombre, por ejemplo «Viaje» o «Fondo de emergencia».')
    if (aim && by && by !== goal?.by && by < today()) return setErr('Esa fecha ya pasó: elige una que venga.')
    onSave({ id: goal?.id, name: name.trim(), target: aim || undefined, by: (aim && by) || undefined, saved: Number(saved) || 0 })
  }
  return (
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="g-name">¿Para qué estás juntando?</label>
        <input id="g-name" className="input" data-af placeholder="Ej: viaje a Cartagena" value={name} onChange={e => { setName(e.target.value); setErr('') }} autoComplete="off" />
        {!goal && <div className="chips" style={{ marginTop: 2 }}>{GOAL_IDEAS.map(x => <button key={x} type="button" className="chip" aria-pressed={name === x} onClick={() => { setName(x); setErr('') }}>{x}</button>)}</div>}
      </div>
      <div className="field"><label htmlFor="g-target">¿Cuánto necesitas? <span className="muted">(opcional)</span></label><MoneyInput id="g-target" value={target} onChange={setTarget} /></div>
      {aim > 0
        ? <div className="field"><label htmlFor="g-by">¿Para cuándo? <span className="muted">(opcional)</span></label>
            <input id="g-by" className="input" type="date" value={by} min={today()} max="2100-12-31" onChange={e => { setBy(e.target.value); setErr('') }} /></div>
        : <p className="hint">Sin monto también sirve: vas apartando lo que puedas, como un colchón.</p>}
      <div className="field"><label htmlFor="g-saved">{goal ? 'Llevas apartado' : <>¿Ya tienes algo apartado? <span className="muted">(opcional)</span></>}</label><MoneyInput id="g-saved" value={saved} onChange={setSaved} /></div>
      {plan?.perMonth > 0 && <p className="hint">Para llegar a tiempo, aparta unos <b className="num">{fmt(plan.perMonth)}</b> al mes, o <b className="num">{fmt(Math.ceil(plan.perMonth / 2))}</b> por quincena.</p>}
      <Err>{err}</Err>
      <Actions onCancel={onClose} onDelete={goal ? () => onDelete(goal.id) : null} label={goal ? 'Guardar cambios' : 'Crear meta'} />
    </form>
  )
}

// ─── DEUDAS PROPIAS ──────────────────────────────────────────────────────────
export function DebtSheet({ open, onClose, mode, debt, tx, accounts = [], onMode, onSave, onPay, onDelete }) {
  const paying = mode === 'pay' && debt && debtStatus(debt, tx).left > 0     // una deuda pagada abre directo su edición
  return (
    <Sheet open={open} onClose={onClose} title={paying ? debt.name : debt ? 'Editar deuda' : 'Nueva deuda'}>
      {paying
        ? <DebtPayForm key="pay" debt={debt} tx={tx} accounts={accounts} onPay={onPay} onEdit={() => onMode('edit')} />
        : <DebtForm key="edit" debt={debt} tx={tx} accounts={accounts} onClose={onClose} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  )
}
function DebtPayForm({ debt, tx, accounts, onPay, onEdit }) {
  const s = debtStatus(debt, tx)
  const [amount, setAmount] = useState(debt.quota ? String(Math.min(debt.quota, s.left)) : '')
  const [date, setDate] = useState(today())
  const [account, setAccount] = useState(lastAccount(accounts))
  const [err, setErr] = useState('')
  const n = Number(amount) || 0
  const rest = s.left - n
  const submit = e => {
    e.preventDefault()
    if (!n) return setErr('Escribe un monto mayor que cero.')
    if (n > s.left) return setErr(`Solo te faltan ${fmt(s.left)}.`)
    rememberAccount(account)
    onPay({ debt, amount: n, date: date || today(), account })
  }
  const quick = [debt.quota && debt.quota < s.left && { label: 'La cuota', v: debt.quota }, { label: 'Todo lo que falta', v: s.left }].filter(Boolean)
  return (
    <form onSubmit={submit}>
      <p className="hint">Te faltan <b className="num">{fmt(s.left)}</b>{s.due ? <>, próxima cuota el {dayShort(s.due)}</> : null}. El abono sale de tu saldo, pero no cuenta como gasto.</p>
      <div className="field"><label htmlFor="d-amt">¿Cuánto abonaste?</label><MoneyInput id="d-amt" autoFocus value={amount} onChange={v => { setAmount(v); setErr('') }} />
        <Quick items={quick} value={n} onPick={v => { setAmount(String(v)); setErr('') }} /></div>
      {accounts.length > 0 && <div className="field"><span className="lbl">¿De qué cuenta salió?</span><AccountPicker label="Cuenta" accounts={accounts} value={account} onChange={setAccount} /></div>}
      <DateField id="d-date" value={date} onChange={setDate} />
      {n > 0 && !err && <p className="hint">{rest <= 0 ? 'Con esto terminas de pagarla.' : `Te quedarán ${fmt(rest)} por pagar${debt.quota ? `: unas ${Math.ceil(rest / debt.quota)} cuotas` : ''}.`}</p>}
      <Err>{err}</Err>
      <div className="actions">
        <button type="button" className="btn btn-ghost" onClick={onEdit}><Pencil aria-hidden="true" />Editar</button>
        <button type="submit" className="btn btn-brass">Guardar abono</button>
      </div>
    </form>
  )
}
function DebtForm({ debt, tx, accounts, onClose, onSave, onDelete }) {
  const s = debt ? debtStatus(debt, tx) : null
  const [name, setName] = useState(debt?.name || '')
  const [left, setLeft] = useState(s ? String(s.left) : '')
  const [quota, setQuota] = useState(debt?.quota ? String(debt.quota) : '')
  const [day, setDay] = useState(debt?.day ? String(debt.day) : '')
  const [inflow, setInflow] = useState(false)
  const [account, setAccount] = useState(lastAccount(accounts))
  const [err, setErr] = useState('')
  const submit = e => {
    e.preventDefault()
    if (!name.trim()) return setErr('Ponle un nombre, por ejemplo «Préstamo Bancolombia» o «ICETEX».')
    if (!debt && !Number(left)) return setErr('Escribe cuánto debes hoy.')
    if (day && (Number(day) < 1 || Number(day) > 31)) return setErr('El día de pago va del 1 al 31.')
    if (inflow) rememberAccount(account)
    onSave({ id: debt?.id, name: name.trim(), left: Number(left) || 0, quota: Number(quota) || undefined, day: Number(day) || undefined, inflow: !debt && inflow, account })
  }
  return (
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="d-name">¿Qué debes o a quién?</label>
        <input id="d-name" className="input" data-af placeholder="Ej: ICETEX o préstamo del banco" value={name} onChange={e => { setName(e.target.value); setErr('') }} autoComplete="off" /></div>
      <div className="field"><label htmlFor="d-left">¿Cuánto debes hoy?</label><MoneyInput id="d-left" value={left} onChange={v => { setLeft(v); setErr('') }} />
        {debt && <p className="hint" style={{ margin: '4px 0 0' }}>Si el banco te dice otra cifra (por los intereses), escríbela aquí y la deuda se pone al día.</p>}</div>
      <div className="field-row">
        <div className="field"><label htmlFor="d-quota">Cuota al mes <span className="muted">(opcional)</span></label><MoneyInput id="d-quota" value={quota} onChange={setQuota} /></div>
        <div className="field"><label htmlFor="d-day">Día de pago <span className="muted">(opcional)</span></label>
          <input id="d-day" className="input" inputMode="numeric" placeholder="Ej: 15" autoComplete="off" value={day} onChange={e => { setDay(e.target.value.replace(/\D/g, '').slice(0, 2)); setErr('') }} /></div>
      </div>
      {!debt && (
        <>
          <div className="field">
            <button type="button" className="switch" aria-pressed={inflow} onClick={() => setInflow(v => !v)}>
              <span className="knob" aria-hidden="true" />
              <span><b>Esa plata me entró a mí</b><small>Suma a tu saldo sin contar como ingreso. Déjalo apagado si el préstamo pagó algo directo, como una moto o la matrícula.</small></span>
            </button>
          </div>
          {inflow && accounts.length > 0 && <div className="field"><span className="lbl">¿A qué cuenta entró?</span><AccountPicker label="Cuenta" accounts={accounts} value={account} onChange={setAccount} /></div>}
        </>
      )}
      <Err>{err}</Err>
      <Actions onCancel={onClose} onDelete={debt ? () => onDelete(debt.id) : null} label={debt ? 'Guardar cambios' : 'Anotar deuda'} />
    </form>
  )
}

// ─── EXPORTAR A EXCEL ────────────────────────────────────────────────────────
const endOf = ym => addDays(shiftMonth(ym, 1) + '-01', -1)
const RANGES = [
  { id: 'mes', label: 'Este mes', of: m => [m + '-01', endOf(m)] },
  { id: 'pasado', label: 'Mes pasado', of: m => [shiftMonth(m, -1) + '-01', endOf(shiftMonth(m, -1))] },
  { id: '3m', label: 'Últimos 3 meses', of: m => [shiftMonth(m, -2) + '-01', endOf(m)] },
  { id: 'año', label: 'Este año', of: m => [m.slice(0, 4) + '-01-01', m.slice(0, 4) + '-12-31'] },
  { id: 'todo', label: 'Todo' },
  { id: 'elegir', label: 'Elegir fechas', Icon: CalendarDays },
]
const year = iso => iso.slice(0, 4)
const rangeLabel = (a, b) => year(a) === year(b) ? `del ${dayShort(a)} al ${dayShort(b)} de ${year(b)}` : `del ${dayShort(a)} de ${year(a)} al ${dayShort(b)} de ${year(b)}`

/** Con `card` exporta solo la tarjeta y ofrece primero el ciclo que se está viendo (`cycle`: [desde, hasta]). */
export function ExportSheet({ open, onClose, ...data }) {
  return <Sheet open={open} onClose={onClose} title={data.card ? 'Exportar la tarjeta a Excel' : 'Exportar a Excel'}><ExportForm {...data} onClose={onClose} /></Sheet>
}
const NONE = []
function ExportForm({ tx = NONE, transfers = NONE, cardTx, accounts = NONE, card, cycle, getCat, onClose }) {
  const m = thisMonth()
  const span = useMemo(() => {                           // primera y última fecha con algo anotado
    let a = '', b = ''
    for (const t of [...tx, ...transfers, ...cardTx]) { if (!a || t.date < a) a = t.date; if (t.date > b) b = t.date }
    return [a || today(), b > today() ? b : today()]
  }, [tx, transfers, cardTx])
  const ranges = cycle ? [{ id: 'ciclo', label: `Ciclo del ${dayShort(cycle[1])}`, of: () => cycle }, ...RANGES] : RANGES
  const [pick, setPick] = useState(ranges[0].id)
  const [from, setFrom] = useState(m + '-01')
  const [to, setTo] = useState(today())
  const [busy, setBusy] = useState(false)
  const R = ranges.find(r => r.id === pick)
  const [a, b] = pick === 'elegir' ? [from, to] : R.of ? R.of(m) : span
  const inR = t => t.date >= a && t.date <= b
  const n = { tx: tx.filter(inR).length, mv: transfers.filter(inR).length, card: cardTx.filter(inR).length }
  const bad = !a || !b || a > b
  const empty = !bad && !n.tx && !n.mv && !n.card
  const what = [n.tx && `${n.tx} movimiento${n.tx !== 1 ? 's' : ''}`, n.mv && `${n.mv} entre cuentas`, n.card && `${n.card} compra${n.card !== 1 ? 's' : ''} con tarjeta`].filter(Boolean)
  const go = async () => {
    setBusy(true)
    try {
      const { downloadExport, downloadCard } = await import('../export')   // se baja solo al exportar: no pesa en el arranque
      const at = { cardTx, getCat, from: a, to: b, label: rangeLabel(a, b) }
      if (card) downloadCard({ ...at, card })
      else downloadExport({ ...at, tx, transfers, accounts })
      onClose()
    } finally { setBusy(false) }
  }
  return (
    <>
      <div className="field"><span className="lbl" id="ex-l">¿De qué fechas?</span>
        <div className="catpick" role="group" aria-labelledby="ex-l">
          {ranges.map(r => <button key={r.id} type="button" className="chip" aria-pressed={pick === r.id} onClick={() => setPick(r.id)}>{r.Icon && <r.Icon aria-hidden="true" />}{r.label}</button>)}
        </div>
      </div>
      {pick === 'elegir' && (
        <div className="field-row">
          <div className="field"><label htmlFor="ex-from">Desde</label><input id="ex-from" className="input" type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} /></div>
          <div className="field"><label htmlFor="ex-to">Hasta</label><input id="ex-to" className="input" type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} /></div>
        </div>
      )}
      <p className="hint" aria-live="polite">
        {bad ? 'La fecha de inicio va antes que la final.'
          : empty ? <>No hay nada anotado {rangeLabel(a, b)}.</>
          : <>{rangeLabel(a, b).replace(/^d/, 'D')}: <b>{what.length > 1 ? what.slice(0, -1).join(', ') + ' y ' + what.at(-1) : what[0]}</b>. Sale un archivo de Excel con un resumen y {card ? 'la lista de compras, con su corte' : 'una hoja para cada cosa'}; también abre en Google Sheets.</>}
      </p>
      <div className="actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn btn-brass" onClick={go} disabled={bad || empty || busy}><Download aria-hidden="true" />Descargar Excel</button>
      </div>
    </>
  )
}
