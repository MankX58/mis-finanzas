import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import SignIn from './SignIn'
import { WifiOff } from 'lucide-react'
import { Brand, Empty } from './components/ui'
import { authClient, deleteAccount, loadState, saveState, signOutHard, Unauthorized } from './auth'
import { DEFAULT_CATS, fixCats, ld, sv } from './finance'

// Todo usuario nuevo empieza desde cero.
const EMPTY = { tx: [], budgets: [], cats: DEFAULT_CATS, card: null, cardTx: [], cardPaid: {}, owedArchived: {}, accounts: [], transfers: [] }

const VERIFIER = 'neon_auth_session_verifier'   // lo pone Neon en la dirección al volver de Google
// Quién usó la app por última vez en este navegador: solo id y nombre (sin correo ni foto). Sirve para abrir sin
// conexión con la copia guardada; se borra al cerrar sesión.
const LAST = 'mf_last_user'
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
  useEffect(() => { if (uid) sv(LAST, { id: uid, name: data.user.name || '' }) }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps
  // Al volver la conexión se revisa la sesión otra vez (sin esto, la app sin conexión se quedaría así)
  useEffect(() => {
    const on = () => { tries.current = 0; refetch() }
    addEventListener('online', on)
    return () => removeEventListener('online', on)
  }, [refetch])
  const last = failed && tries.current >= 3 ? ld(LAST, null) : null
  // Sin red pero con datos guardados aquí: abre con ellos; lo que anotes se sube cuando vuelva la conexión.
  if (last?.id && ld(`mf:${last.id}`, null)) return <UserApp key={last.id} uid={last.id} user={{ id: last.id, name: last.name }} />
  if (failed && tries.current >= 3) return (
    <div className="splash">
      <Empty Icon={WifiOff} title="No pudimos conectarnos" action={<button className="btn btn-brass" onClick={() => { tries.current = 0; refetch() }}>Reintentar</button>}>No se pudo revisar tu sesión. Mira si tienes internet y vuelve a intentar.</Empty>
    </div>
  )
  // Quien ya entró en este navegador ve su copia guardada al instante, mientras el servidor confirma la sesión
  // (antes, Inicio esperaba esa ida y vuelta). Es lo mismo que ya se muestra sin conexión; si la sesión no sigue, pasa a la entrada.
  // Mientras tanto no habla con el servidor (ready=false): con una sesión vencida, eso cerraría y recargaría en bucle.
  const known = ld(LAST, null)
  if (isPending && known?.id && ld(`mf:${known.id}`, null)) return <UserApp key={known.id} uid={known.id} user={{ id: known.id, name: known.name }} ready={false} />
  if (isPending || failed) return <Splash />
  if (!uid) { localStorage.removeItem(LAST); return <SignIn notice={notice} /> }   // el servidor dice que no hay sesión: la próxima vez no se abre la copia
  return <UserApp key={uid} uid={uid} user={data.user} ready />   // mismo key que la copia de arriba: no se vuelve a montar
}

// ponytail: último en escribir gana sobre el documento entero; merge por campo si dos dispositivos editan a la vez.
function UserApp({ uid, user, ready }) {
  const cacheKey = `mf:${uid}`, pendingKey = `mf:pending:${uid}`
  const [initial, setInitial] = useState(null)
  const [rev, setRev] = useState(0) // sube cuando llegan datos de otro dispositivo → App se remonta con ellos
  // Al remontar con datos nuevos no se repiten las entradas animadas: la pantalla ya estaba a la vista
  useEffect(() => { document.documentElement.classList.toggle('calm', rev > 0) }, [rev])
  const [sync, setSync] = useState('saved')   // saved · saving · offline · error: se muestra arriba (móvil) o en la barra (PC)
  const timer = useRef(0), latest = useRef(null)
  const live = useRef(ready)   // sesión confirmada: solo entonces se sube o se trae algo
  live.current = ready
  const pending = () => ld(pendingKey, false)

  // En la consola nunca va el error con su contenido: podría llevar montos o notas de la persona.
  const push = async () => {
    clearTimeout(timer.current)
    if (!latest.current || !live.current) return
    setSync('saving')
    try { await saveState(latest.current); localStorage.removeItem(pendingKey); setSync('saved') } catch (e) {
      if (e instanceof Unauthorized) return signOutHard() // lo pendiente queda en este dispositivo para el próximo inicio
      setSync(navigator.onLine ? 'error' : 'offline')
      console.warn('[finanzas] no se pudo guardar; queda pendiente en este dispositivo')
    }
  }

  // Trae lo del servidor; si difiere de lo local (cambios de otro dispositivo), lo aplica.
  // Con una hoja abierta no: remontar la app cerraría lo que estás escribiendo. Se revisa en la próxima vuelta.
  const editing = () => !!document.querySelector('dialog[open]')
  const pull = async () => {
    if (!live.current || pending() || editing()) return
    try {
      const remote = await loadState()
      if (pending() || editing()) return // se editó mientras cargaba
      const s = { ...EMPTY, ...(remote || {}) }
      s.cats = fixCats(s.cats)
      if (JSON.stringify(s) !== JSON.stringify(ld(cacheKey, null))) { sv(cacheKey, s); setInitial(s); setRev(r => r + 1) }
      setSync('saved')
    } catch (e) {
      if (e instanceof Unauthorized) return signOutHard()
      if (!navigator.onLine) setSync('offline')
      console.warn('[finanzas] no se pudo cargar')
    }
  }

  useEffect(() => {
    const local = ld(cacheKey, null)
    if (local) { const s = { ...EMPTY, ...local }; setInitial({ ...s, cats: fixCats(s.cats) }) } // muestra la caché al instante (lo que falte, vacío)
    const onVis = () => {
      if (pending()) push() // lo que no se pudo guardar antes
      else if (document.visibilityState === 'visible') pull() // también re-verifica la sesión contra el servidor
    }
    const onShow = e => { if (e.persisted) window.location.reload() } // volver con «atrás» tras cerrar sesión no muestra la app cacheada
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pageshow', onShow)
    const onOffline = () => setSync('offline')
    window.addEventListener('online', onVis)
    window.addEventListener('offline', onOffline)
    if (!navigator.onLine) setSync('offline')
    return () => { window.removeEventListener('online', onVis); window.removeEventListener('offline', onOffline); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pageshow', onShow) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Con la sesión confirmada (al montar, o cuando llega mientras se veía la copia): sube lo pendiente o trae lo del servidor
  useEffect(() => {
    if (!ready) return
    const local = ld(cacheKey, null)
    if (local && pending()) { latest.current = latest.current || local; push() } // cambios sin sincronizar ganan
    else pull().finally(() => setInitial(i => i || EMPTY))
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  const onChange = s => {
    latest.current = s
    sv(cacheKey, s); sv(pendingKey, true)
    setSync(navigator.onLine ? 'saving' : 'offline')
    clearTimeout(timer.current)
    timer.current = setTimeout(push, 800)
  }

  // Salir de forma segura: si quedó algo sin subir, Ajustes pregunta qué hacer (keep: true lo guarda aquí para la
  // próxima vez, false lo borra de este navegador). Sin respuesta todavía, devuelve 'pending'.
  const onSignOut = async keep => {
    await push()
    const left = ld(pendingKey, false)
    if (left && keep === undefined) return 'pending'
    if (!left || keep === false) { localStorage.removeItem(cacheKey); localStorage.removeItem(pendingKey) }
    localStorage.removeItem(LAST)
    await signOutHard()
  }

  // Borrar todo: primero el servidor (si falla, aquí no se toca nada); luego lo de este navegador y la sesión.
  const onDeleteAccount = async () => {
    clearTimeout(timer.current); latest.current = null
    await deleteAccount()
    for (const k of Object.keys(localStorage)) if (k.startsWith('mf')) localStorage.removeItem(k)
    await signOutHard()
  }

  return initial
    ? <Suspense fallback={<Splash />}><App key={rev} user={user} initial={initial} onChange={onChange} onSignOut={onSignOut} onDeleteAccount={onDeleteAccount} sync={sync} onRetry={push} /></Suspense>
    : <Splash />

}
