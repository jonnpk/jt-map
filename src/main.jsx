import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './App.css'

// 주소가 /admin 이면 관리자 화면으로 연다. (페이지가 둘뿐이라 라우터 라이브러리 없이 처리)
const isAdmin = window.location.pathname.replace(/\/$/, '') === '/admin'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App admin={isAdmin} />
  </StrictMode>,
)
