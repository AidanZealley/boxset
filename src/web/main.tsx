import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { followDisplay } from './lib/display.ts'
import { screenKey } from './lib/key.ts'
import { NoKey, Screen } from './screen.tsx'

if (screenKey) {
  followDisplay()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{screenKey ? <Screen /> : <NoKey />}</StrictMode>,
)
