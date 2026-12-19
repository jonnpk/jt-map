import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './App.css'

// 주소가 /admin 이면 관리자 화면으로 연다. (페이지가 둘뿐이라 라우터 라이브러리 없이 처리)
const isAdmin = window.location.pathname.replace(/\/$/, '') === '/admin'
// 관리자 화면만: 장소·짬뽕집 입력 칸 글꼴 프리텐다드 (2026-12-19 JONN 요청, 도트 글꼴은 0/O·l/1 같은 글자가 헷갈려서).
// 공개 화면 방문자는 이 글꼴을 받지 않는다. 쓰는 글자 조각만 그때그때 받는 묶음(dynamic subset). SIL OFL.
if (isAdmin) import('pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App admin={isAdmin} />
  </StrictMode>,
)
