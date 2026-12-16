// Neon Auth servido desde nuestro propio dominio (vercel.json manda /api/auth/* aquí). Si el navegador le hablara directo a
// neon.tech, la cookie de sesión sería «de terceros»: en el computador se bloquea o se borra y la sesión se cierra sola.
import { handleAuthRequest, parseSetCookies, serializeSetCookie } from '@neon/auth/server'

const PASS = ['content-type', 'set-auth-jwt']

async function handler(req) {
  const url = new URL(req.url)
  const path = url.searchParams.get('path') ?? url.pathname.replace(/^\/api\/auth\/?/, '')
  url.searchParams.delete('path')
  if (!/^[\w-]+(\/[\w-]+)*$/.test(path)) return Response.json({ message: 'Not found' }, { status: 404 })
  const body = req.method === 'GET' ? undefined : await req.text()
  const res = await handleAuthRequest(process.env.NEON_AUTH_BASE_URL.replace(/\/$/, ''), new Request(url, { method: req.method, headers: req.headers, body }), path)
  const headers = new Headers({ 'cache-control': 'private, no-store' })
  for (const h of PASS) if (res.headers.get(h)) headers.set(h, res.headers.get(h))
  for (const c of res.headers.getSetCookie().flatMap(parseSetCookies)) {
    headers.append('set-cookie', serializeSetCookie({ ...c, domain: undefined, partitioned: undefined, sameSite: 'lax', secure: true, httpOnly: true }))
  }
  return new Response(res.body, { status: res.status, headers })
}

export { handler as GET, handler as POST }
