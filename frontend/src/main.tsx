import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { AppRoutes, Providers } from './App'
import { ScrollToTop } from './components/ScrollToTop'
import './styles.css'
import './calm.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Providers>
        <ScrollToTop />
        <AppRoutes />
      </Providers>
    </BrowserRouter>
  </StrictMode>,
)
