import { useEffect, useMemo, useState } from 'react'
import KoreaMap from './KoreaMap.jsx'
import Legend from './Legend.jsx'
import AdminPanel from './AdminPanel.jsx'
import { supabase, supabaseConfigError } from './supabase.js'
import { makeStatusMap } from './visitStatus.js'

// admin = true 이면 /admin 화면: 지역을 클릭해서 상태를 고칠 수 있다.
export default function App({ admin = false }) {
  const [visits, setVisits] = useState(null) // DB에서 받은 방문 기록
  const [error, setError] = useState(supabaseConfigError)
  const [regionIds, setRegionIds] = useState(null) // 지도에 있는 모든 지역 id
  const [selected, setSelected] = useState(null) // 관리자가 고른 지역 { id, label }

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

  return (
    <div className="app">
      <header className="header">
        <h1>국내여행 지도</h1>
        {error && <p className="map-message">방문 기록을 불러오지 못했어요 ({error})</p>}
        {visits && regionIds && (
          <Legend regionIds={regionIds} statusMap={statusMap} />
        )}
      </header>

      {/* 관리자 패널은 헤더 밖에 둬서, 휴대폰에서 지도를 내려도 화면 위에 붙어 있게 한다. */}
      {admin && visits && (
        <AdminPanel selected={selected} statusMap={statusMap} onSaved={updateVisit} />
      )}

      <main className="map-area">
        <KoreaMap
          statusMap={statusMap}
          onLoad={setRegionIds}
          onSelect={admin ? setSelected : undefined}
          selectedId={selected?.id}
        />
      </main>

      <footer className="footer">
        지도 데이터: 통계청 SGIS, vuski/admdongkor (CC BY 4.0)
      </footer>
    </div>
  )
}
