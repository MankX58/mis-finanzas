import { ArrowDownRight, ArrowUpRight, ArrowLeftRight, Check, Pencil, Trash2 } from 'lucide-react'
import { memo } from 'react'
import { fmt, hexAlpha } from '../finance'

// memo: al cargar más filas en Movimientos, las que ya están no se vuelven a dibujar.
export default memo(TxRow)
export const TransferRow = memo(TransferRowBase)

/** Fila de movimiento: nombre y monto arriba, «categoría · cuenta» en gris abajo.
 *  Toda la fila abre la edición; en escritorio aparecen acciones al pasar el cursor.
 *  Un gasto pagado por otra persona muestra quién te debe; ya cobrado, el monto queda tachado (volvió a tu saldo). */
function TxRow({ tx, cat, account, onEdit, onDelete, onSettle, i = 0, anim = true, extra }) {
  const inc = tx.type === 'income'
  const Icon = inc ? ArrowUpRight : ArrowDownRight
  const owed = tx.who && `${tx.who} ${tx.settled ? 'te pagó' : 'te debe'}`
  const meta = [owed, cat.name, account?.name].filter(Boolean).join(' · ')
  return (
    <div className={anim ? 'txrow rise' : 'txrow'} style={anim ? { '--i': Math.min(i, 8) * .5 } : undefined}>
      <button className="txrow-main" onClick={() => onEdit(tx.id)} aria-label={`${inc ? 'Ingreso' : 'Gasto'}: ${tx.note || cat.name}, ${inc ? '+' : '−'}${fmt(tx.amount)}, ${meta}. Editar`}>
        <span className="txrow-ico" style={{ background: hexAlpha(cat.color, .16), color: cat.color }} aria-hidden="true"><Icon /></span>
        <span className="txrow-info">
          <span className="txrow-name">{tx.note || cat.name}</span>
          <span className="txrow-meta"><i className="dot" style={{ background: tx.who ? 'var(--ext)' : cat.color }} aria-hidden="true" /><span>{meta}</span>{extra}</span>
        </span>
        <span className={`txrow-amt num ${inc ? 'pos' : ''} ${tx.who && tx.settled ? 'muted done' : ''}`}>{inc ? '+' : '−'}{fmt(tx.amount)}</span>
      </button>
      {onDelete && (
        <span className="txrow-act">
          {tx.who && onSettle && <button className={`icon-btn ${tx.settled ? 'on' : ''}`} onClick={() => onSettle(tx)} aria-pressed={!!tx.settled}
            title={tx.settled ? 'Marcar como pendiente' : 'Ya me pagó'} aria-label={`${tx.who} pagó ${tx.note || cat.name}`}><Check /></button>}
          <button className="icon-btn hov" onClick={() => onEdit(tx.id)} title="Editar" aria-label={`Editar ${tx.note || cat.name}`}><Pencil /></button>
          <button className="icon-btn danger hov" onClick={() => onDelete(tx.id)} title="Eliminar" aria-label={`Eliminar ${tx.note || cat.name}`}><Trash2 /></button>
        </span>
      )}
    </div>
  )
}

/** Transferencia entre cuentas: no es ingreso ni gasto, así que el monto va en gris y sin signo. */
function TransferRowBase({ t, from, to, onEdit, i = 0, anim = true }) {
  const route = `${from?.name || 'Cuenta borrada'} → ${to?.name || 'Cuenta borrada'}`
  return (
    <div className={anim ? 'txrow rise' : 'txrow'} style={anim ? { '--i': Math.min(i, 8) * .5 } : undefined}>
      <button className="txrow-main" onClick={() => onEdit(t.id)} aria-label={`Transferencia de ${from?.name || 'cuenta'} a ${to?.name || 'cuenta'}, ${fmt(t.amount)}. Editar`}>
        <span className="txrow-ico transfer-ico" aria-hidden="true"><ArrowLeftRight /></span>
        <span className="txrow-info">
          <span className="txrow-name">{t.note || 'Movimiento entre cuentas'}</span>
          <span className="txrow-meta"><span>{route}</span></span>
        </span>
        <span className="txrow-amt num muted">{fmt(t.amount)}</span>
      </button>
    </div>
  )
}
