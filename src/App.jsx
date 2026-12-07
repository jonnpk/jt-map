import { useEffect, useMemo, useState } from 'react'
import KoreaMap from './KoreaMap.jsx'
import Hud from './Hud.jsx'
import RegionSheet from './RegionSheet.jsx'
import AdminPanel from './AdminPanel.jsx'
import { supabase, supabaseConfigError } from './supabase.js'
import { makeStatusMap, statusOf } from './visitStatus.js'

// 시트·관리자 판이 화면 아래를 차지하는 높이 (지도를 그만큼 피해서 밀어 올린다)
const SHEET_HEIGHT = 190
const ADMIN_HEIGHT_MOBILE = 300

// 마우스가 없는 기기(휴대폰·태블릿)인지: 이런 기기에서는 툴팁 대신 아래 시트를 쓴다.
function useTouchDevice() {
  const query = '(hover: none)'
  const [touch, setTouch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setTouch(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return touch
}

// admin = true 이면 /admin 화면: 지역을 골라서 상태를 고칠 수 있다.
export default function App({ admin = false }) {
  const [visits, setVisits] = useState(null) // DB에서 받은 방문 기록
  const [error, setError] = useState(supabaseConfigError)
  const [regions, setRegions] = useState(null) // 지도에 있는 모든 지역 정보
  const [picked, setPicked] = useState(null) // 탭(휴대폰)하거나 관리자가 고른 지역
  const touch = useTouchDevice()

  useEffect(() => {
    if (!supabase) return
    supabase
      .from('visits')
      .select('id:region_id, rating')
      .then(({ data, error }) => (error ? setError(error.message) : setVisits(data)))
  }, [])

  // 저장에 성공하면 화면의 목록도 바로 고친다. rating이 없으면 = 안 가봄 = 목록에서 뺀다.
  function updateVisit(id, rating) {
    setVisits((list) => [...list.filter((v) => v.id !== id), ...(rating ? [{ id, rating }] : [])])
  }

  const statusMap = useMemo(() => makeStatusMap(visits ?? []), [visits])
  const regionIds = useMemo(() => regions?.map((r) => r.id), [regions])
  const ready = visits && regions

  // PC 일반 화면에서는 툴팁으로 충분하니 클릭해도 아무것도 고르지 않는다.
  const canPick = admin || touch
  const showSheet = !admin && touch && picked
  const avoidBottom = showSheet ? SHEET_HEIGHT : admin && touch ? ADMIN_HEIGHT_MOBILE : 0

  const visited = ready ? regionIds.filter((id) => statusOf(statusMap, id) !== 'none').length : 0

  return (
    <div className="app">
      <KoreaMap
        statusMap={statusMap}
        onLoad={setRegions}
        onPick={canPick ? setPicked : undefined}
        pickedId={canPick ? picked?.id : undefined}
        avoidBottom={avoidBottom}
        ariaLabel={
          ready
            ? `대한민국 시·군 방문 지도: 전국 ${regionIds.length}곳 중 ${visited}곳 방문`
            : '대한민국 시·군 방문 지도'
        }
      />

      <Hud regionIds={ready ? regionIds : null} statusMap={statusMap} />

      {error && <p className="map-message error">방문 기록을 불러오지 못했어요 ({error})</p>}

      {showSheet && (
        <RegionSheet
          region={picked}
          statusKey={statusOf(statusMap, picked.id)}
          onClose={() => setPicked(null)}
        />
      )}

      {admin && visits && (
        <AdminPanel
          selected={picked}
          regions={regions}
          onSelect={setPicked}
          statusMap={statusMap}
          onSaved={updateVisit}
        />
      )}

      <footer className="credit">지도 데이터: 통계청 SGIS, vuski/admdongkor (CC BY 4.0)</footer>
    </div>
  )
}
