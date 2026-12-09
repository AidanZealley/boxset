import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { followDisplay } from './lib/display.ts'
import { Screen } from './screen.tsx'

followDisplay()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Screen />
  </StrictMode>,
)
