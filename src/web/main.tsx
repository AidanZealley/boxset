import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { followDisplay } from './lib/display.ts'
import { screenKey } from './lib/key.ts'
import { NoKey, Screen } from './screen.tsx'

// Vite's dev build only; production builds leave the dev tools out.
const Dev = import.meta.env.DEV
  ? lazy(() => import('./devtools/index.tsx'))
  : null

if (screenKey) {
  followDisplay()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {!screenKey ? (
      <NoKey />
    ) : Dev && location.pathname === '/dev' ? (
      <Suspense>
        <Dev page />
      </Suspense>
    ) : (
      <>
        <Screen />
        {Dev && (
          <Suspense>
            <Dev />
          </Suspense>
        )}
      </>
    )}
  </StrictMode>,
)
