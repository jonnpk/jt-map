import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { starText } from './visitStatus.js'
import PlaceList from './PlaceList.jsx'
import Stars from './Stars.jsx'
import { CategoryCounts } from './PlaceBits.jsx'
import { PLACES_TITLE } from './texts.js'
import { ShopList } from './JjBits.jsx'
import CityShare from './CityShare.jsx'
import { SEOUL_ID } from './seoulGu.js'
import SeoulMap from './SeoulMap.jsx'

// 지역을 골랐을 때 나오는 정보 판: 이름, 별점(안 가봄), 기억에 남는 장소(JONN's Pick).
// - 휴대폰(card = false): 아래에서 올라오는 시트
// - PC(card = true): 클릭하면 오른쪽 아래에 떠 있는 카드 (툴팁과 달리 링크를 누를 수 있다)
// ref: 화면 아래를 얼마나 가리는지 App이 재려고 붙인다.
// focusPlaceId: 랜덤 Pick으로 고른 장소. 목록에서 그 장소가 있는 쪽을 펴고 라임색으로 강조한다.
// shops: 짬뽕 모드(시안)일 때 이 지역 짬뽕집들. 있으면 장소 대신 짬뽕 기록을 보여준다.
// seoul: 휴대폰 짬뽕 모드에서 서울(또는 서울 구)을 골랐을 때 { starMap, focusStars, onPick, seoulRegion }.
//        있으면 서울을 확대한 구 지도 카드(SeoulMap)를 넣는다.
export default function RegionSheet({ region, stars, places, focusPlaceId, card = false, onClose, ref, shops, seoul }) {
  const jj = !!shops
  const sheetRef = useRef(null)
  useSwipeDown(card ? null : sheetRef, onClose)
  useSteadyHeight(sheetRef, seoul ? 'seoul' : null, region.id)
  // 시트 하나에 이름표(ref) 두 개: App이 높이를 재는 것 + 쓸어내리기용
  const setRefs = useCallback(
    (el) => {
      sheetRef.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )
  return (
    <section
      ref={setRefs}
      className={`sheet${card ? ' sheet-card' : ''}${seoul ? ' has-seoul' : ''}`}
      aria-label={`${region.label} 정보`}
    >
      <div className="sheet-handle" />
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title">{region.label}</h2>
          {region.sido && <p className="sheet-sub">{region.sido}</p>}
        </div>
        <div className="sheet-actions">
          {/* 가본(먹어본) 도시만 공유: 도시 링크 + 도시 카드 그림 (CityShare.jsx) */}
          {stars > 0 && <CityShare region={region} stars={stars} places={places} shops={shops} jj={jj} />}
          <button className="sheet-close" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
      </div>
      {stars ? (
        <p className="sheet-status">
          {jj && <span className="jj-best-word">최고</span>}
          <Stars value={stars} size={18} />
          {!jj && <b>{starText(stars)}</b>}
          {jj && <span className="jj-bowls">짬뽕집 {shops.length}곳</span>}
        </p>
      ) : (
        <p className="sheet-status status-none">{jj ? '아직 안 먹어봄' : '안 가봄'}</p>
      )}
      {seoul && (
        <SeoulMap
          starMap={seoul.starMap}
          focusStars={seoul.focusStars}
          pickedId={region.id}
          onPick={seoul.onPick}
          seoulRegion={seoul.seoulRegion}
        />
      )}
      {jj && shops.length > 0 && (
        <div className="sheet-places">
          <h3 className="places-title">
            짬뽕 기록 <b>{shops.length}</b>
          </h3>
          <ShopList shops={shops} resetKey={region.id} focusId={focusPlaceId} showGu={region.id === SEOUL_ID} />
        </div>
      )}
      {!jj && places?.length > 0 && (
        <div className="sheet-places">
          <h3 className="places-title">
            {PLACES_TITLE} <b>{places.length}</b>
            <CategoryCounts places={places} />
          </h3>
          <PlaceList places={places} links resetKey={region.id} focusId={focusPlaceId} />
        </div>
      )}
    </section>
  )
}

// 서울 카드에서 구를 바꿔 누르는 동안 시트 높이를 그대로 둔다.
// 시트는 화면 아래에 붙어 있어서, 짬뽕집 수가 다른 구로 바뀌면 시트 키가 줄고 늘면서 서울 지도가 손가락 밑에서
// 위아래로 움직인다. 그래서 같은 묶음(group, 예: 서울)을 보는 동안은 가장 높았던 키(min-height)를 유지한다.
function useSteadyHeight(sheetRef, group, key) {
  const tallest = useRef({ group: null, h: 0 })
  useLayoutEffect(() => {
    const el = sheetRef.current
    if (!el) return
    const t = tallest.current
    el.style.minHeight = ''
    if (t.group !== group) Object.assign(t, { group, h: 0 })
    if (!group) return
    t.h = Math.max(t.h, el.offsetHeight)
    el.style.minHeight = `${t.h}px`
  })
}

// ─────────────────────────────────────────────────────────────
// 쓸어내려서 닫기 (휴대폰 시트)
// 서랍을 손으로 밀어 닫는 것처럼: 손가락을 따라 시트가 내려가고,
// 충분히 내렸거나(CLOSE_DISTANCE) 휙 빠르게 내렸으면(CLOSE_SPEED) 끝까지 내려가며 닫힌다.
// 조금만 내렸다 놓으면 제자리로 돌아온다.
// 목록이 길어서 시트 안을 스크롤한 상태라면, 먼저 맨 위까지 올린 다음에 쓸어내려야 닫힌다.
// ─────────────────────────────────────────────────────────────
const START_MOVE = 6 // 이만큼(px) 내려가야 "쓸어내리기"로 본다 (그 전엔 그냥 탭)
const CLOSE_DISTANCE = 90 // 이만큼(px) 넘게 내리면 닫힘
const CLOSE_SPEED = 0.5 // 1밀리초에 이만큼(px) 넘게 빠르게 내리면 짧아도 닫힘
const SNAP = 'transform 0.2s ease-out'

function useSwipeDown(sheetRef, onClose) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const el = sheetRef?.current
    if (!el) return
    let start = null // { y, t, atTop }
    let dragging = false
    let dy = 0
    let recent = [] // 최근 손가락 위치 [{ y, t }] — 마지막 순간의 빠르기를 재려고
    let closing = false

    const move = (to, animate) => {
      el.style.transition = animate ? SNAP : 'none'
      el.style.transform = to ? `translateY(${to})` : ''
    }

    function onStart(e) {
      if (closing || e.touches.length !== 1) return (start = null)
      start = { y: e.touches[0].clientY, t: e.timeStamp, atTop: el.scrollTop <= 0 }
      dragging = false
      dy = 0
      recent = []
    }

    function onMove(e) {
      if (!start) return
      if (e.touches.length !== 1) {
        start = null
        if (dragging) move('', true)
        return
      }
      dy = e.touches[0].clientY - start.y
      recent = [...recent.filter((r) => e.timeStamp - r.t < 120), { y: dy, t: e.timeStamp }]
      if (!dragging) {
        if (!start.atTop || dy < START_MOVE) {
          if (Math.abs(dy) > START_MOVE) start = null // 위로 밀었거나 스크롤 중이면 시트 안 스크롤에 맡긴다
          return
        }
        dragging = true
      }
      e.preventDefault() // 페이지 스크롤·당겨서 새로고침 대신 시트를 움직인다
      move(`${Math.max(0, dy - START_MOVE)}px`, false)
    }

    function onEnd(e) {
      if (!start) return
      // 손을 떼기 직전 0.1초쯤 동안 얼마나 빨리 내려갔는지
      const first = recent[0] ?? { y: 0, t: start.t }
      const speed = (dy - first.y) / Math.max(16, e.timeStamp - first.t)
      const wasDragging = dragging
      start = null
      dragging = false
      if (!wasDragging) return
      if (dy > CLOSE_DISTANCE || (speed > CLOSE_SPEED && dy > 30)) {
        closing = true
        move('100%', true)
        setTimeout(() => closeRef.current?.(), 200)
      } else {
        move('', true)
      }
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [sheetRef])
}
