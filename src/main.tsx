import './polyfill'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { RootErrorBoundary } from './RootErrorBoundary.tsx'
import { SolanaProviders } from './SolanaProviders.tsx'

const el = document.getElementById('root')
if (!el) {
  document.body.innerHTML = '<p style="padding:24px">找不到 #root 节点</p>'
} else {
  createRoot(el).render(
    <StrictMode>
      <RootErrorBoundary>
        <SolanaProviders>
          <App />
        </SolanaProviders>
      </RootErrorBoundary>
    </StrictMode>
  )
}
