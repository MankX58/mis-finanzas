import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import SignIn from './SignIn'
import { WifiOff } from 'lucide-react'
import { Brand, Empty } from './components/ui'
import { authClient, loadState, saveState, signOutHard, Unauthorized } from './auth'
import { DEFAULT_CATS, ld, sv } from './finance'

// Todo usuario nuevo empieza desde cero.
const EMPTY = { tx: [], budgets: [], cats: DEFAULT_CATS, card: null, cardTx: [], cardPaid: {}, owedArchived: {}, accounts: [], transfers: [] }

const VERIFIER = 'neon_auth_session_verifier'   // lo pone Neon en la dirección al volver de Google
const Splash = () => <div className="splash"><Brand size={44} /></div>

// La app va en su propio archivo: la pantalla de entrada no espera a bajarla. Empieza a bajar ya, en paralelo
// con la consulta de sesión, así quien ya entró tampoco espera de más.
const appChunk = import('./App')
const App = lazy(() => appChunk)

export default function Root() {
  const { data, isPending, error, refetch } = authClient.useSession()
  const uid = data?.user?.id
  // Sin respuesta no es lo mismo que sin sesión: se reintenta en vez de pedir que entre otra vez.
  // Un 4xx sí es una respuesta: pasa al volver de Google con un código vencido, ya usado o pedido desde otra pestaña.
  const rejected = !uid && error?.status >= 400 && error.status < 500 && error.status !== 429
  const failed = !uid && !!error && !rejected
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const url = new URL(window.location.href)
    if (!rejected || !url.searchParams.has(VERIFIER)) return
    url.searchParams.delete(VERIFIER) // mientras siga en la dirección, cada consulta de sesión lo repite y falla
    window.history.replaceState(null, '', url)
    setNotice('No se completó la entrada. Vuelve a intentarlo.')
    refetch()
  }, [rejected]) // eslint-disable-line react-hooks/exhaustive-deps
  const tries = useRef(0)
  useEffect(() => {
    if (!failed || ++tries.current > 3) return
    const t = setTimeout(refetch, tries.current * 1000)
    return () => clearTimeout(t)
  }, [failed, error]) // eslint-disable-line react-hooks/exhaustive-deps
  if (failed && tries.current >= 3) return (
    <div className="splash">
      <Empty Icon={WifiOff} title="No pudimos conectarnos" action={<button className="btn btn-brass" onClick={() => { tries.current = 0; refetch() }}>Reintentar</button>}>No se pudo revisar tu sesión. Mira si tienes internet y vuelve a intentar.</Empty>
    </div>
  )
  if (isPending || failed) return <Splash />
  if (!uid) return <SignIn notice={notice} />
  return <UserApp key={uid} uid={uid} user={data.user} />
}

// ponytail: último en escribir gana sobre el documento entero; merge por campo si dos dispositivos editan a la vez.
function UserApp({ uid, user }) {
  const cacheKey = `mf:${uid}`, pendingKey = `mf:pending:${uid}`
  const [initial, setInitial] = useState(null)
  const [rev, setRev] = useState(0) // sube cuando llegan datos de otro dispositivo → App se remonta con ellos
  const timer = useRef(0), latest = useRef(null)
  const pending = () => ld(pendingKey, false)

  const push = async () => {
    clearTimeout(timer.current)
    if (!latest.current) return
    try { await saveState(latest.current); localStorage.removeItem(pendingKey) } catch (e) {
      if (e instanceof Unauthorized) return signOutHard() // lo pendiente queda en este dispositivo para el próximo inicio
      console.error('[finanzas] no se pudo guardar:', e)
    }
  }

  // Trae lo del servidor; si difiere de lo local (cambios de otro dispositivo), lo aplica.
  const pull = async () => {
    if (pending()) return
    try {
      const remote = await loadState()
      if (pending()) return // se editó mientras cargaba
      const s = { ...EMPTY, ...(remote || {}) }
      if (JSON.stringify(s) !== JSON.stringify(ld(cacheKey, null))) { sv(cacheKey, s); setInitial(s); setRev(r => r + 1) }
    } catch (e) {
      if (e instanceof Unauthorized) return signOutHard()
      console.error('[finanzas] no se pudo cargar:', e)
    }
  }

  useEffect(() => {
    const local = ld(cacheKey, null)
    if (local) setInitial(local) // muestra la caché al instante
    if (local && pending()) { latest.current = local; push() } // cambios sin sincronizar ganan
    else pull().finally(() => setInitial(i => i || EMPTY))
    const onVis = () => {
      if (pending()) push() // lo que no se pudo guardar antes
      else if (document.visibilityState === 'visible') pull() // también re-verifica la sesión contra el servidor
    }
    const onShow = e => { if (e.persisted) window.location.reload() } // volver con «atrás» tras cerrar sesión no muestra la app cacheada
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pageshow', onShow)
    window.addEventListener('online', onVis)
    return () => { window.removeEventListener('online', onVis); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pageshow', onShow) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const onChange = s => {
    latest.current = s
    sv(cacheKey, s); sv(pendingKey, true)
    clearTimeout(timer.current)
    timer.current = setTimeout(push, 800)
  }

  const onSignOut = async () => {
    await push()
    if (!ld(pendingKey, false)) localStorage.removeItem(cacheKey) // conserva lo no sincronizado para el próximo inicio
    await signOutHard()
  }

  return initial ? <Suspense fallback={<Splash />}><App key={rev} user={user} initial={initial} onChange={onChange} onSignOut={onSignOut} /></Suspense> : <Splash />
}
