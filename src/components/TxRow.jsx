import { ArrowDownRight, ArrowUpRight, ArrowLeftRight, Pencil, Trash2 } from 'lucide-react'
import { memo } from 'react'
import { fmt, hexAlpha } from '../finance'

// memo: al cargar más filas en Movimientos, las que ya están no se vuelven a dibujar.
export default memo(TxRow)
export const TransferRow = memo(TransferRowBase)

/** Fila de movimiento: nombre y monto arriba, «categoría · cuenta» en gris abajo.
 *  Toda la fila abre la edición; en escritorio aparecen acciones al pasar el cursor. */
function TxRow({ tx, cat, account, onEdit, onDelete, i = 0, anim = true, extra }) {
  const inc = tx.type === 'income'
  const Icon = inc ? ArrowUpRight : ArrowDownRight
  const meta = [cat.name, account?.name, tx.who].filter(Boolean).join(' · ')
  return (
    <div className={anim ? 'txrow rise' : 'txrow'} style={anim ? { '--i': Math.min(i, 8) * .5 } : undefined}>
      <button className="txrow-main" onClick={() => onEdit(tx.id)} aria-label={`${inc ? 'Ingreso' : 'Gasto'}: ${tx.note || cat.name}, ${inc ? '+' : '−'}${fmt(tx.amount)}, ${meta}. Editar`}>
        <span className="txrow-ico" style={{ background: hexAlpha(cat.color, .16), color: cat.color }} aria-hidden="true"><Icon /></span>
        <span className="txrow-info">
          <span className="txrow-name">{tx.note || cat.name}</span>
          <span className="txrow-meta"><i className="dot" style={{ background: cat.color }} aria-hidden="true" /><span>{meta}</span>{extra}</span>
        </span>
        <span className={`txrow-amt num ${inc ? 'pos' : ''}`}>{inc ? '+' : '−'}{fmt(tx.amount)}</span>
      </button>
      {onDelete && (
        <span className="txrow-act">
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
