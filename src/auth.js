import { createAuthClient } from '@neon/auth'
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters'

// Por nuestro dominio (api/auth.js), no directo a neon.tech: así la cookie de sesión es propia y el navegador no la borra.
const BASE = `${window.location.origin}/api/auth`
export const authClient = createAuthClient(BASE, { adapter: BetterAuthReactAdapter() })

/** El servidor ya no reconoce la sesión (revocada, caducada o cerrada en otro sitio). */
export class Unauthorized extends Error {}

/** Cierra sesión y comprueba que de verdad se cerró; si la cookie sobrevivió, se lo pide directo a Neon. Siempre recarga. */
export async function signOutHard() {
  try { await authClient.signOut() } catch { /* se comprueba abajo */ }
  try {
    const r = await fetch(`${BASE}/get-session?disableCookieCache=true`, { credentials: 'include', cache: 'no-store' })
    const d = r.ok ? await r.json().catch(() => null) : null
    if (d?.session) await fetch(`${BASE}/sign-out`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: '{}' })
  } catch { /* sin red: igual se recarga y la app pide entrar */ }
  window.location.replace('/') // recarga completa: sin caché de sesión en memoria
}

// El JWT viene en session.token (el SDK lo inyecta desde la cabecera set-auth-jwt).
// No usar authClient.token(): el SDK enruta /token por la caché de getSession y devuelve la sesión, sin .token.
const isJwt = t => typeof t === 'string' && t.split('.').length === 3
async function getJwt() {
  const { data } = await authClient.getSession()
  return isJwt(data?.session?.token) ? data.session.token : freshJwt()
}
// Directo a Neon Auth (cookie de sesión), sin la caché del SDK. Una falla pasajera (red, servidor ocupado) es un Error
// cualquiera y se reintenta después; Unauthorized solo si Neon confirma que no hay sesión, porque cierra la app.
async function freshJwt() {
  const res = await fetch(`${BASE}/token`, { credentials: 'include', cache: 'no-store' })
  const t = res.ok ? (await res.json()).token : null
  if (isJwt(t)) return t
  if (res.status === 401) {
    const s = await fetch(`${BASE}/get-session?disableCookieCache=true`, { credentials: 'include', cache: 'no-store' })
    if (s.ok && (await s.json()) === null) throw new Unauthorized('Sin sesión')
  }
  throw new Error('No se pudo comprobar la sesión')
}

async function api(method, body) {
  const call = jwt => fetch('/api/state', {
    method, body, cache: 'no-store',
    headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' },
  })
  const res = await call(await getJwt())
  return res.status === 401 ? call(await freshJwt()) : res // pase vencido (reloj del equipo atrasado): se pide otro y ya
}

/** null = usuario nuevo (sin fila todavía). Lanza si la red/servidor falla. */
export async function loadState() {
  const res = await api('GET')
  if (!res.ok) throw new Error('No se pudo cargar')
  return (await res.json()).data
}

export async function saveState(state) {
  const res = await api('PUT', JSON.stringify(state))
  if (!res.ok) throw new Error('No se pudo guardar')
}

/** Borra en el servidor tus datos y tu cuenta (Ajustes → Privacidad y datos). */
export async function deleteAccount() {
  const res = await api('DELETE')
  if (!res.ok) throw new Error('No se pudo borrar')
}
