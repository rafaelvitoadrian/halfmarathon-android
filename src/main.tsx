import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './assets/font/manrope.css'
import './styles.css'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { android, attachAndroidBack, loadAndroidJournal } from './android'

async function start() {
  if (!android) registerSW({ immediate: true })
  const journal = android ? await loadAndroidJournal() : undefined
  if (android) {
    document.documentElement.dataset.platform = 'android'
    void attachAndroidBack().catch(() => {})
  }
  createRoot(document.getElementById('root')!).render(<StrictMode><App journal={journal} /></StrictMode>)
}

void start()
