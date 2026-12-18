import React from 'react'
import ReactDOM from 'react-dom/client'
import Root from './Root'
import './index.css'
import './views.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
)

// Abre sin conexión (public/sw.js). Solo en producción: en desarrollo serviría archivos viejos.
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
