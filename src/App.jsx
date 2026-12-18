import { useEffect, useMemo, useRef, useState } from 'react'
import KoreaMap from './KoreaMap.jsx'
import Hud from './Hud.jsx'
import RegionSheet from './RegionSheet.jsx'
import SeoulPopup from './SeoulPopup.jsx'
import AdminPanel from './AdminPanel.jsx'
import DbNotice from './DbNotice.jsx'
import RegionSearch from './RegionSearch.jsx'
import RandomPick from './RandomPick.jsx'
import ShareButton from './ShareButton.jsx'
import TipDialog from './TipDialog.jsx'
import { supabase, supabaseConfigError } from './supabase.js'
import { makeStarMap, setPalette, starsOf } from './visitStatus.js'
import { JJ_PALETTE, bestScoreMap, groupShops, meanderUrl } from './jjamppong.js'
import { groupByRegion } from './places.js'
import { findCity } from './cityLink.js'
import { GU_REGIONS, SEOUL_ID, withSeoulGu } from './seoulGu.js'
import { MOBILE_MAX } from './dotGrid.js'

const NO_PLACES = []

// 주소 뒤에 ?mode=jj 를 붙이면 짬뽕 모드로 시작한다 (예: https://www.jt-map.com/?mode=jj — 짬뽕 지도만 공유할 때)
const startParams = new URLSearchParams(window.location.search)
const startMode = startParams.get('mode') === 'jj' ? 'jj' : 'travel'
// 주소 뒤에 ?city=속초시 를 붙이면 그 도시 정보가 바로 펼쳐진다 (도시 공유 링크, src/cityLink.js)
const startCity = startParams.get('city')
const JJ_PAL = JJ_PALETTE

// 짬뽕 모드에서 화면 곳곳(글자 강조·테두리·별)에 쓰는 색 (App.css 의 :root 값을 덮어쓴다)
const jjVars = (p) => ({
  '--jj': p.shades[5],
  '--high': p.shades[5],
  // :root의 --glow는 라임으로 굳어 있어서 (var(--high)가 :root에서 미리 계산됨) 빨강으로 다시 정한다
  '--glow': `0 0 6px ${p.shades[5]}`,
  '--mid': p.shades[3.5],
  '--low': p.shades[1.5],
  '--none': p.none,
  '--text': '#ECE6E8',
  '--muted': 'rgba(236, 230, 232, 0.55)',
  '--star-empty': '#3A3033',
  '--meander': meanderUrl(p.shades[4]),
})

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

// 휴대폰 폭(지도 자리가 휴대폰 배치)인지: 서울 구를 지도 옆 상자 대신 서울 팝업으로 보여준다.
function usePhoneWidth() {
  const [phone, setPhone] = useState(() => window.innerWidth < MOBILE_MAX)
  useEffect(() => {
    const update = () => setPhone(window.innerWidth < MOBILE_MAX)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return phone
}

const isSeoulFamily = (r) => !!r && (r.id === SEOUL_ID || !!r.gu)

// admin = true 이면 /admin 화면: 지역을 골라서 상태를 고칠 수 있다.
export default function App({ admin = false }) {
  const [visits, setVisits] = useState(null) // DB에서 받은 방문 기록
  const [places, setPlaces] = useState([]) // DB에서 받은 인상적인 장소 (전체)
  const [shops, setShops] = useState([]) // DB에서 받은 짬뽕집 (전체, 짬뽕 모드)
  const [error, setError] = useState(supabaseConfigError)
  const [slow, setSlow] = useState(false) // 방문 기록이 SLOW_MS 넘게 안 오는 중
  const [regions, setRegions] = useState(null) // 지도에 있는 모든 지역 정보
  const [picked, setPicked] = useState(null) // 탭(휴대폰)하거나 관리자가 고른 지역
  const [pickedPlace, setPickedPlace] = useState(null) // 랜덤 Pick으로 고른 장소 id (목록에서 강조)
  const [fly, setFly] = useState(null) // 랜덤 Pick: 지도가 날아갈 지역 { id }
  const [focusStars, setFocusStars] = useState(0) // 범례에서 고른 별점 (0 = 전체)
  const [mode, setMode] = useState(startMode) // 여행 | 짬뽕(jj)
  const [tipFor, setTipFor] = useState(undefined) // 짬뽕 맛집 제보 창: undefined = 닫힘, null = 지역 없이, 지역 = 그 지역 카드에서 엶
  const jj = mode === 'jj'
  const [seoulPop, setSeoulPop] = useState(false) // 서울 팝업이 열려 있는지 (휴대폰)
  const popOpenRef = useRef(false) // 같은 값 (뒤로가기 처리에서 바로 읽으려고)
  const [popBottom, setPopBottom] = useState(0) // 서울 팝업 아래 끝 (px). 시트는 이 아래까지만 올라온다
  // 고를 수 있는 지역: 전국 시·군 + 서울 25개 구 (src/seoulGu.js). 숫자·범례는 전국 시·군만 센다.
  // 여행 모드 구는 지도 서울 상자·팝업에서 누를 때만 쓴다 (별점·장소는 서울 하나라서 검색·관리자 목록엔 안 넣는다).
  const pickable = useMemo(() => (regions ? [...regions, ...GU_REGIONS] : regions), [regions])
  const searchable = jj ? pickable : regions
  setPalette(jj ? JJ_PAL : null)
  // 첫 화면 등장 애니메이션 동안 지금까지 불이 켜진 지역들 (null = 다 켜짐).
  // 공개 화면은 처음에 "아직 하나도 안 켜짐"으로 시작해서, 숫자가 0부터 올라가게 한다.
  const [introLit, setIntroLit] = useState(() => (admin ? null : new Set()))
  const touch = useTouchDevice()
  const phone = usePhoneWidth()
  // 휴대폰: 서울을 누르면 시트 대신 서울 팝업 (PC·태블릿은 지도 옆 서울 상자). 여행·짬뽕 모드 모두 (2026-12-18)
  const popMode = phone && !admin
  const popOpen = popMode && seoulPop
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
      .select('id, region_id, name, category, naver_url, tipped_by, created_at')
      .then(({ data, error }) =>
        error ? console.warn('장소를 불러오지 못했어요:', error.message) : setPlaces(data),
      )
    // 짬뽕집도 부수 기능: 못 불러와도(예: 아직 jjamppong 표를 안 만듦) 지도는 그대로
    supabase
      .from('jjamppong')
      .select('id, region_id, name, bowls, menu, memo, naver_url, tipped_by, created_at')
      .then(({ data, error }) =>
        error ? console.warn('짬뽕집을 불러오지 못했어요:', error.message) : setShops(data),
      )
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])

  // 지역 고르기 (지도·검색). 랜덤 Pick으로 고른 장소 강조는 지운다.
  // 휴대폰에서 서울(또는 서울 구)을 고르면 시트 대신 서울 팝업을 연다.
  // 관리자 화면 여행 모드: 서울 상자에서 구를 눌러도 서울 하나를 고친다 (여행 별점은 서울 하나).
  function pick(region) {
    if (popMode && isSeoulFamily(region)) return openSeoulPopup(region)
    if (admin && !jj && region?.gu) region = regions?.find((r) => r.id === SEOUL_ID) ?? null
    setPicked(region)
    setPickedPlace(null)
  }

  // ── 서울 팝업 (휴대폰, src/SeoulPopup.jsx) ──
  // 휴대폰 뒤로가기 버튼으로 닫을 수 있게, 팝업과 시트를 열 때마다 브라우저 방문 기록에 한 칸씩 쌓는다.
  // 비유: 책갈피를 꽂아 두는 것. 뒤로가기를 누르면 맨 위 책갈피(시트)부터 하나씩 빠지며 닫힌다.
  //  - { jt: 'seoul' }       : 서울 팝업만 열린 상태
  //  - { jt: 'seoul-sheet' } : 팝업 위에 구(또는 서울 전체) 시트까지 열린 상태
  // ✕ 버튼·바깥 누르기로 닫을 때도 쌓아 둔 책갈피를 같이 빼서(history.back) 뒤로가기 기록이 꼬이지 않게 한다.
  function openSeoulPopup(region) {
    if (!popOpenRef.current) {
      window.history.pushState({ jt: 'seoul' }, '')
      popOpenRef.current = true
      setSeoulPop(true)
    }
    if (region?.gu) pickInPopup(region)
  }
  function pickInPopup(region) {
    if (!region) return closeSheetInPopup()
    if (window.history.state?.jt !== 'seoul-sheet') window.history.pushState({ jt: 'seoul-sheet' }, '')
    setPicked(region)
    setPickedPlace(null)
  }
  function closeSheetInPopup() {
    if (window.history.state?.jt === 'seoul-sheet') window.history.back()
    else setPicked(null)
  }
  function closeSeoulPopup() {
    const at = window.history.state?.jt
    if (at === 'seoul-sheet') window.history.go(-2)
    else if (at === 'seoul') window.history.back()
    else {
      popOpenRef.current = false
      setSeoulPop(false)
      setPicked(null)
    }
  }
  // 뒤로가기(또는 위 함수들의 history.back)가 일어나면: 시트 책갈피가 빠졌으면 시트만, 팝업 책갈피까지 빠졌으면 팝업도 닫는다
  useEffect(() => {
    const onPop = (e) => {
      if (!popOpenRef.current) return
      setPicked(null)
      setPickedPlace(null)
      if (e.state?.jt !== 'seoul') {
        popOpenRef.current = false
        setSeoulPop(false)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // 랜덤 Pick: JONN's Pick 장소 중 하나를 골라 그 지역으로 날아가고 정보 카드(시트)를 연다.
  // 짬뽕 모드 주사위 = 오늘의 짬뽕: 짬뽕집 하나를 골라 그 지역으로 날아간다
  function randomPick() {
    const byId = new Map(pickable?.map((r) => [r.id, r]))
    const pool = (jj ? shops : places).filter((p) => byId.has(p.region_id))
    if (!pool.length) return
    // 방금 본 장소는 다시 안 나오게 (장소가 둘 이상일 때)
    const fresh = pool.length > 1 ? pool.filter((p) => p.id !== pickedPlace) : pool
    const item = fresh[Math.floor(Math.random() * fresh.length)]
    setFocusStars(0) // 별점 거르기 중이면 풀어서 날아간 지역이 어둡게 보이지 않게
    const region = byId.get(item.region_id)
    // 휴대폰에서 서울이면 서울 팝업 + 그 시트 (서울 전체로 기록된 곳이면 서울 전체 목록)
    if (popMode && isSeoulFamily(region)) {
      openSeoulPopup(region)
      if (!region.gu) pickInPopup(region)
    } else setPicked(region)
    setPickedPlace(item.id)
    setFly({ id: item.region_id, at: Date.now() })
  }

  function changeMode(next) {
    if (popOpenRef.current) closeSeoulPopup()
    setMode(next)
    // 관리자 화면에서 서울 구를 고치던 중에 여행 모드로 돌아가면 서울 하나로 (여행 별점은 서울 하나)
    if (admin && next !== 'jj' && picked?.gu) setPicked(regions?.find((r) => r.id === SEOUL_ID) ?? null)
    setFocusStars(0)
    setPickedPlace(null)
  }

  // 도시 링크(?city=)로 들어왔으면: 지도가 준비되자마자 그 도시로 날아가서 정보(시트·카드)를 연다
  useEffect(() => {
    if (admin || !startCity || !pickable) return
    const region = findCity(pickable, startCity)
    if (!region) return
    if (window.innerWidth < MOBILE_MAX && isSeoulFamily(region)) openSeoulPopup(region)
    else setPicked(region)
    setFly({ id: region.id, at: Date.now() })
    // 처음 한 번만 (모드를 바꿔도 다시 날아가지 않게)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin, regions])

  // 범례 별점 거르기: Esc를 누르면 풀린다
  useEffect(() => {
    if (!focusStars) return
    const onKey = (e) => e.key === 'Escape' && setFocusStars(0)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusStars])

  // 저장에 성공하면 화면의 목록도 바로 고친다. rating(별점)이 없으면 = 안 가봄 = 목록에서 뺀다.
  function updateVisit(id, rating) {
    setVisits((list) => [...list.filter((v) => v.id !== id), ...(rating ? [{ id, rating }] : [])])
  }

  // 여행 별점 표: 서울 별점을 25개 구에도 붙인다 (서울 상자·팝업의 구 색, src/seoulGu.js 의 withSeoulGu)
  const visitMap = useMemo(() => withSeoulGu(makeStarMap(visits ?? [])), [visits])
  const shopMap = useMemo(() => bestScoreMap(shops), [shops])
  const shopsByRegion = useMemo(() => groupShops(shops), [shops])
  const starMap = jj ? shopMap : visitMap
  const placesByRegion = useMemo(() => groupByRegion(places), [places])
  // 공개 화면에서 보는 장소: 서울 구를 누르면 서울 장소 (장소도 서울 하나로 기록한다)
  const placesShown = useMemo(() => {
    const seoul = placesByRegion.get(SEOUL_ID)
    if (!seoul) return placesByRegion
    const map = new Map(placesByRegion)
    for (const g of GU_REGIONS) if (!map.has(g.id)) map.set(g.id, seoul)
    return map
  }, [placesByRegion])
  const placesOf = (id) => (admin ? placesByRegion : placesShown).get(id) ?? NO_PLACES
  const regionIds = useMemo(() => regions?.map((r) => r.id), [regions])
  const ready = visits && regions

  // 지역을 클릭/탭하면 고른다.
  // - 휴대폰: 아래 시트 / PC: 오른쪽 아래 카드 (툴팁은 마우스를 따라다녀서 링크를 누를 수 없으니까)
  // - 관리자 화면: 편집 판
  const showSheet = !admin && picked
  const seoulRegion = regions?.find((r) => r.id === SEOUL_ID) ?? null
  const avoidBottom = touch ? bottomHeight : 0

  const visited = ready ? regionIds.filter((id) => starsOf(starMap, id) > 0).length : 0

  // 위쪽 숫자·진행 바·범례 개수는 등장 애니메이션 동안 켜진 지역만 센다 (0부터 차르르 올라간다)
  const hudStarMap = useMemo(
    () => (introLit ? new Map([...starMap].filter(([id]) => introLit.has(id))) : starMap),
    [starMap, introLit],
  )

  return (
    <div className={jj ? 'app mode-jj' : 'app'} style={jj ? jjVars(JJ_PAL) : { '--jj': JJ_PAL.shades[5] }}>
      <KoreaMap
        starMap={starMap}
        onLoad={setRegions}
        placesByRegion={placesShown}
        onPick={pick}
        pickedId={popOpen ? SEOUL_ID : picked?.id}
        avoidBottom={popOpen ? 0 : avoidBottom}
        searchBar={!admin}
        intro={!admin}
        dataReady={!!visits}
        onIntro={setIntroLit}
        focusStars={focusStars}
        onClearFocus={() => setFocusStars(0)}
        fly={fly}
        shopsByRegion={jj ? shopsByRegion : null}
        mode={jj ? 'jj' : 'travel'}
        ariaLabel={
          ready
            ? `대한민국 시·군 방문 지도: 전국 ${regionIds.length}곳 중 ${visited}곳 방문`
            : '대한민국 시·군 방문 지도'
        }
      />

      <Hud
        regionIds={ready ? regionIds : null}
        starMap={hudStarMap}
        rider={!admin}
        focusStars={focusStars}
        onFocusStars={admin ? undefined : setFocusStars}
        mode={jj ? 'jj' : 'travel'}
        onMode={changeMode}
        bowls={shops.length}
        onTip={!admin && ready ? setTipFor : undefined}
        share={
          // 공개 화면에만 (관리자 화면은 편집 판 안에 공유 이미지 칸이 따로 있다).
          // 등장 애니메이션 중이어도 그림은 전체 기록(starMap)으로 만든다.
          !admin && ready && <ShareButton starMap={starMap} mode={jj ? 'jj' : 'travel'} shops={shops.length} shopList={shops} />
        }
        search={
          // 공개 화면에만: 관리자 화면에는 편집 판 안에 따로 검색칸이 있다
          !admin &&
          ready && (
            <div className="search-row">
              <RegionSearch regions={searchable} starMap={starMap} onPick={pick} />
              {(jj ? shops.length > 0 : places.length > 0) && (
                <RandomPick onPick={randomPick} mode={jj ? 'jj' : 'travel'} />
              )}
              {/* 휴대폰에서만 보이는 공유하기 (PC는 정보 카드의 "여정 N%" 줄 오른쪽에 있다) */}
              <ShareButton starMap={starMap} mode={jj ? 'jj' : 'travel'} shops={shops.length} shopList={shops} place="row" />
            </div>
          )
        }
      />

      {/* 방문 기록이 없는데 오류가 났거나 너무 오래 걸리면 안내. 늦게라도 도착하면 저절로 사라진다. */}
      {!visits && (error || slow) && <DbNotice admin={admin} />}

      {popOpen && (
        <SeoulPopup
          starMap={starMap}
          focusStars={focusStars}
          pickedId={picked?.id}
          mode={jj ? 'jj' : 'travel'}
          onPick={pickInPopup}
          onShowAll={() => seoulRegion && pickInPopup(seoulRegion)}
          onClose={closeSeoulPopup}
          onBottom={setPopBottom}
        />
      )}

      {showSheet && (
        <RegionSheet
          region={picked}
          stars={starsOf(starMap, picked.id)}
          starMap={starMap}
          places={placesOf(picked.id)}
          focusPlaceId={pickedPlace}
          card={!touch}
          shops={jj ? (shopsByRegion.get(picked.id) ?? []) : undefined}
          onClose={popOpen ? closeSheetInPopup : () => pick(null)}
          overPopup={popOpen ? popBottom : 0}
          // 여행 모드 구 카드에서 추천하면 서울로 받는다 (여행 기록은 서울 하나)
          onTip={admin ? undefined : (r) => setTipFor(!jj && r?.gu ? seoulRegion : r)}
          ref={touch ? bottomRef : undefined}
        />
      )}

      {admin && visits && (
        <AdminPanel
          selected={picked}
          regions={searchable}
          onSelect={pick}
          starMap={starMap}
          onSaved={updateVisit}
          places={picked ? placesOf(picked.id) : NO_PLACES}
          onPlacesChange={setPlaces}
          jj={jj}
          shops={picked ? (shopsByRegion.get(picked.id) ?? NO_PLACES) : NO_PLACES}
          onShopsChange={setShops}
          shopCount={shops.length}
          allShops={shops}
          ref={touch ? bottomRef : undefined}
        />
      )}

      {/* 방문자 제보 창 (공개 화면, src/TipDialog.jsx): 짬뽕 = 맛집 제보, 여행 = "여기 가보세요!" 장소 추천.
          tipFor = 제보에 붙일 지역 (없으면 null) */}
      {tipFor !== undefined && !admin && (
        <TipDialog
          key={mode}
          kind={jj ? 'jj' : 'travel'}
          region={tipFor}
          existing={jj ? shops : places}
          onClose={() => setTipFor(undefined)}
        />
      )}

      <footer className="credit">지도 데이터: 통계청 SGIS, vuski/admdongkor (CC BY 4.0)</footer>
    </div>
  )
}
