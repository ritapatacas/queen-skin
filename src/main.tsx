import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ManagePage } from './manage/ManagePage'
import { useIsManagePage } from './manage/route'

function Root() {
  return useIsManagePage() ? <ManagePage /> : <App />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
