import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { probeWebpSupport } from './engines/webpSupport'

const container = document.querySelector('#root[data-tool]')
if (container) {
  const root = createRoot(container)
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) root.unmount()
  })
  root.render(
    <StrictMode>
      <App webpProbes={probeWebpSupport()} />
    </StrictMode>,
  )
}
