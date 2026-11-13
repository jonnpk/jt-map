import { useEffect, useMemo, useState } from 'react'
import KoreaMap from './KoreaMap.jsx'
import Legend from './Legend.jsx'
import { supabase } from './supabase.js'
import { makeStatusMap } from './visitStatus.js'

export default function App() {
  const [visits, setVisits] = useState(null) // DB에서 받은 방문 기록
  const [error, setError] = useState(null)
  const [regionIds, setRegionIds] = useState(null) // 지도에 있는 모든 지역 id

  useEffect(() => {
    supabase
      .from('visits')
      .select('id:region_id, rating')
      .then(({ data, error }) => (error ? setError(error.message) : setVisits(data)))
  }, [])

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

      <main className="map-area">
        <KoreaMap statusMap={statusMap} onLoad={setRegionIds} />
      </main>

      <footer className="footer">
        지도 데이터: 통계청 SGIS, vuski/admdongkor (CC BY 4.0)
      </footer>
    </div>
  )
}
