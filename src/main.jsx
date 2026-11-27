import React from 'react'
import ReactDOM from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import App from './App'
import './styles/index.css'

// Erros fora do React (promessas esquecidas) não podem derrubar a interface
window.addEventListener('unhandledrejection', (e) => {
  console.error('[Aurum] promessa rejeitada:', e.reason)
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="never">
      <App />
    </MotionConfig>
  </React.StrictMode>,
)
