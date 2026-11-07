import { useMemo, useState } from 'react'
import KoreaMap from './KoreaMap.jsx'
import Legend from './Legend.jsx'
import visits from './data/visits.json' // 임시 데이터 (4단계에서 Supabase로 바뀜)
import { makeStatusMap } from './visitStatus.js'

export default function App() {
  const statusMap = useMemo(() => makeStatusMap(visits), [])
  const [regionIds, setRegionIds] = useState(null) // 지도에 있는 모든 지역 id

  return (
    <div className="app">
      <header className="header">
        <h1>국내여행 지도</h1>
        {regionIds && (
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
