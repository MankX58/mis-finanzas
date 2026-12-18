// Un documento JSON por usuario. Auth: JWT de Neon Auth (Authorization: Bearer) verificado contra el JWKS de la rama.
import { neon } from '@neondatabase/serverless'
import { createRemoteJWKSet, jwtVerify } from 'jose'

let sql, jwks
const init = () => {
  sql ??= neon(process.env.DATABASE_URL)
  jwks ??= createRemoteJWKSet(new URL(`${process.env.NEON_AUTH_BASE_URL.replace(/\/$/, '')}/.well-known/jwks.json`))
}

// Neon Auth también entrega tokens anónimos (sin sesión, rol «anonymous», sub «anonymous») firmados con la misma
// clave: se rechazan, o cualquiera podría leer y escribir una fila compartida.
async function userId(req) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, jwks)
    return payload.role === 'anonymous' || payload.sub === 'anonymous' ? null : payload.sub || null
  } catch { return null }
}

// Forma del documento que guarda la app (App.jsx → onChange). Solo esas claves; tx es obligatoria.
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v)
const LISTS = ['tx', 'budgets', 'cardTx', 'accounts', 'transfers', 'debts', 'goals']   // debts y goals: Planes (solo van si hay alguna)
const MAPS = ['cardPaid', 'owedArchived']
// Tolerante con lo que pudieron dejar versiones viejas (monto null por un parseFloat vacío, fecha vacía), para no bloquear el guardado.
const item = t => obj(t) && (t.amount == null || Number.isFinite(t.amount)) && (t.date === undefined || /^(\d{4}-\d{2}-\d{2})?$/.test(t.date))
export function validState(d) {
  if (!obj(d) || !Array.isArray(d.tx)) return false
  for (const [k, v] of Object.entries(d)) {
    if (LISTS.includes(k)) { if (!Array.isArray(v) || !v.every(item)) return false }
    else if (MAPS.includes(k)) { if (!obj(v) || !Object.values(v).every(x => x === null || typeof x !== 'object')) return false }
    else if (k === 'cats') { if (!obj(v) || !Object.values(v).every(l => Array.isArray(l) && l.every(obj))) return false }
    else if (k === 'card') { if (v !== null && !obj(v)) return false }
    else if (k === 'settings') { if (!obj(v)) return false }   // día de pago y otras preferencias que viajan con la cuenta
    else return false
  }
  return true
}

// Datos de cada persona: que ningún navegador ni caché intermedia los guarde.
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } })

export async function GET(req) {
  init()
  const id = await userId(req)
  if (!id) return json({ error: 'Unauthorized' }, 401)
  const rows = await sql`select data from finanzas_state where user_id = ${id}`
  return json({ data: rows[0]?.data ?? null })
}

export async function PUT(req) {
  init()
  const id = await userId(req)
  if (!id) return json({ error: 'Unauthorized' }, 401)
  const body = await req.text()
  if (body.length > 2_000_000) return json({ error: 'Too large' }, 413)
  let data
  try { data = JSON.parse(body) } catch { return json({ error: 'Invalid JSON' }, 400) }
  if (!validState(data)) return json({ error: 'Invalid state' }, 400)
  await sql`
    insert into finanzas_state (user_id, data, updated_at) values (${id}, ${JSON.stringify(data)}::jsonb, now())
    on conflict (user_id) do update set data = excluded.data, updated_at = now()`
  return json({ ok: true })
}

// «Borrar mis datos y mi cuenta» (Ajustes): el documento y el usuario. Sesiones y vínculos con Google se van con el
// usuario (en neon_auth las tablas que lo referencian borran en cascada).
export async function DELETE(req) {
  init()
  const id = await userId(req)
  if (!id) return json({ error: 'Unauthorized' }, 401)
  await sql.transaction([
    sql`delete from finanzas_state where user_id = ${id}`,
    sql`delete from neon_auth."user" where id = ${id}::uuid`,
  ])
  return json({ ok: true })
}

