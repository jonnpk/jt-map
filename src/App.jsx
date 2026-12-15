import { useEffect, useMemo, useState } from 'react'
import KoreaMap from './KoreaMap.jsx'
import Hud from './Hud.jsx'
import RegionSheet from './RegionSheet.jsx'
import AdminPanel from './AdminPanel.jsx'
import DbNotice from './DbNotice.jsx'
import RegionSearch from './RegionSearch.jsx'
import { supabase, supabaseConfigError } from './supabase.js'
import { makeStarMap, starsOf } from './visitStatus.js'
import { groupByRegion } from './places.js'

const NO_PLACES = []

// 방문 기록이 이 시간(밀리초) 안에 안 오면 안내 카드를 띄운다.
// Supabase가 잠들어 있으면 오류가 바로 오지 않고 한참 기다리기만 할 때가 있어서다.
const SLOW_MS = 8000

// 화면 아래에 붙은 판(시트·관리자 판)의 높이를 잰다. 장소 개수에 따라 높이가 달라지기 때문.
// 지도는 이 높이만큼 피해서, 고른 지역이 판에 가려지지 않게 위로 밀려 올라간다.
function useHeight() {
  const [el, setEl] = useState(null)
  const [height, setHeight] = useState(0)
  useEffect(() => {
    if (!el) return setHeight(0)
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, height]
}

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
  const [places, setPlaces] = useState([]) // DB에서 받은 인상적인 장소 (전체)
  const [error, setError] = useState(supabaseConfigError)
  const [slow, setSlow] = useState(false) // 방문 기록이 SLOW_MS 넘게 안 오는 중
  const [regions, setRegions] = useState(null) // 지도에 있는 모든 지역 정보
  const [picked, setPicked] = useState(null) // 탭(휴대폰)하거나 관리자가 고른 지역
  const touch = useTouchDevice()
  const [bottomRef, bottomHeight] = useHeight()

  useEffect(() => {
    if (!supabase) return
    supabase
      .from('visits')
      .select('id:region_id, rating')
      .then(({ data, error }) => {
        if (!error) return setVisits(data)
        console.warn('방문 기록을 불러오지 못했어요:', error.message)
        setError(error.message)
      })
    // 장소는 부수 기능이라, 불러오지 못해도(예: 아직 places 표를 안 만듦) 지도는 그대로 보여준다.
    supabase
      .from('places')
      .select('id, region_id, name, category, naver_url, created_at')
      .then(({ data, error }) =>
        error ? console.warn('장소를 불러오지 못했어요:', error.message) : setPlaces(data),
      )
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])

  // 저장에 성공하면 화면의 목록도 바로 고친다. rating(별점)이 없으면 = 안 가봄 = 목록에서 뺀다.
  function updateVisit(id, rating) {
    setVisits((list) => [...list.filter((v) => v.id !== id), ...(rating ? [{ id, rating }] : [])])
  }

  const starMap = useMemo(() => makeStarMap(visits ?? []), [visits])
  const placesByRegion = useMemo(() => groupByRegion(places), [places])
  const placesOf = (id) => placesByRegion.get(id) ?? NO_PLACES
  const regionIds = useMemo(() => regions?.map((r) => r.id), [regions])
  const ready = visits && regions

  // 지역을 클릭/탭하면 고른다.
  // - 휴대폰: 아래 시트 / PC: 오른쪽 아래 카드 (툴팁은 마우스를 따라다녀서 링크를 누를 수 없으니까)
  // - 관리자 화면: 편집 판
  const showSheet = !admin && picked
  const avoidBottom = touch ? bottomHeight : 0

  const visited = ready ? regionIds.filter((id) => starsOf(starMap, id) > 0).length : 0

  return (
    <div className="app">
      <KoreaMap
        starMap={starMap}
        onLoad={setRegions}
        placesByRegion={placesByRegion}
        onPick={setPicked}
        pickedId={picked?.id}
        avoidBottom={avoidBottom}
        searchBar={!admin}
        ariaLabel={
          ready
            ? `대한민국 시·군 방문 지도: 전국 ${regionIds.length}곳 중 ${visited}곳 방문`
            : '대한민국 시·군 방문 지도'
        }
      />

      <Hud
        regionIds={ready ? regionIds : null}
        starMap={starMap}
        rider={!admin}
        search={
          // 공개 화면에만: 관리자 화면에는 편집 판 안에 따로 검색칸이 있다
          !admin && ready && <RegionSearch regions={regions} starMap={starMap} onPick={setPicked} />
        }
      />

      {/* 방문 기록이 없는데 오류가 났거나 너무 오래 걸리면 안내. 늦게라도 도착하면 저절로 사라진다. */}
      {!visits && (error || slow) && <DbNotice admin={admin} />}

      {showSheet && (
        <RegionSheet
          region={picked}
          stars={starsOf(starMap, picked.id)}
          places={placesOf(picked.id)}
          card={!touch}
          onClose={() => setPicked(null)}
          ref={touch ? bottomRef : undefined}
        />
      )}

      {admin && visits && (
        <AdminPanel
          selected={picked}
          regions={regions}
          onSelect={setPicked}
          starMap={starMap}
          onSaved={updateVisit}
          places={picked ? placesOf(picked.id) : NO_PLACES}
          onPlacesChange={setPlaces}
          ref={touch ? bottomRef : undefined}
        />
      )}

      <footer className="credit">지도 데이터: 통계청 SGIS, vuski/admdongkor (CC BY 4.0)</footer>
    </div>
  )
}
