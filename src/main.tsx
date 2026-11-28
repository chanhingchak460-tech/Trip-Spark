import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/base.css'

// 只有在 JS 可用時才套用 reveal 的「先隱藏、進場顯示」；
// 若 JS 失效，內容仍然完整可見。
document.documentElement.classList.add('js')

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('找不到 #root 掛載節點')

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
