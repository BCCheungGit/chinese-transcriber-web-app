import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const root = createRoot(document.getElementById('root')!)

// Dev-only harness route (/harness) for running the transcription pipeline
// on real images; the DEV guard strips it from production builds.
if (import.meta.env.DEV && window.location.pathname === '/harness') {
  void import('./dev/HarnessPage').then(({ default: HarnessPage }) => {
    root.render(
      <StrictMode>
        <HarnessPage />
      </StrictMode>,
    )
  })
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
