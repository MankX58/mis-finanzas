import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// En dev, /api/state y /api/auth los sirven los mismos handlers que las funciones de Vercel (api/*.js).
const devApi = () => ({
  name: 'dev-api',
  configureServer(server) {
    for (const name of ['state', 'auth']) server.middlewares.use('/api/' + name, async (req, res) => {
      const handler = (await server.ssrLoadModule(`/api/${name}.js`))[req.method]
      if (!handler) { res.statusCode = 405; return res.end() }
      const chunks = []
      for await (const c of req) chunks.push(c)
      const body = chunks.length ? Buffer.concat(chunks) : undefined
      const out = await handler(new Request(`http://${req.headers.host}${req.originalUrl}`, { method: req.method, headers: req.headers, body }))
      res.statusCode = out.status
      out.headers.forEach((v, k) => res.setHeader(k, k === 'set-cookie' ? out.headers.getSetCookie() : v))
      res.end(Buffer.from(await out.arrayBuffer()))
    })
  },
})

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), '')) // DATABASE_URL y NEON_AUTH_BASE_URL para el handler en dev
  return {
    plugins: [react(), devApi()],
  }
})
