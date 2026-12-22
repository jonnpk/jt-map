import { useCallback, useEffect, useRef } from 'react'

// ─────────────────────────────────────────────────────────────
// 관리자 편집 판의 틀. 휴대폰에서는 서랍처럼 내렸다 올릴 수 있다 (2026-12-22 JONN 요청:
// 판이 항상 떠 있어서 아래쪽 지역을 고르기 힘들었다).
//  - 아래로 쓸어내리기(또는 손잡이 누르기) → 손잡이 줄만 남기고 내려간다 = "접힘"
//  - 손잡이 줄을 누르거나 위로 쓸어올리기 → 다시 올라온다
//  - 접힌 채로 지도에서 지역을 고르면 → 그 지역 편집 칸이 저절로 올라온다 (App.jsx 의 pick)
// 지역 시트(useSwipeDown.js)는 쓸어내리면 "닫혀서 사라지지만", 이 판은 사라지지 않고 접히기만 한다.
// 그래서 적다 만 글자도 그대로 남아 있다.
// PC·태블릿에서는 손잡이가 안 보이고 예전처럼 떠 있는 카드다 (src/App.css 의 .admin-grip).
// ─────────────────────────────────────────────────────────────
const START_MOVE = 6 // 이만큼(px) 움직여야 쓸기로 본다 (그 전엔 그냥 누르기)
const FOLD_DISTANCE = 70 // 이만큼(px) 넘게 밀면 접히거나 펴진다
const FOLD_SPEED = 0.5 // 1밀리초에 이만큼(px) 넘게 휙 밀면 짧아도 접히거나 펴진다

// label: 접혔을 때 손잡이 아래에 보이는 글자
export default function AdminSheet({ phone, folded, onFold, label, children, ref }) {
  const sheetRef = useRef(null)
  const isFolded = phone && folded
  useSwipeFold(sheetRef, phone, isFolded, onFold)

  // 판 하나에 이름표(ref) 두 개: App이 높이를 재는 것 + 쓸기용
  const setRefs = useCallback(
    (el) => {
      sheetRef.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )

  return (
    <div ref={setRefs} className={isFolded ? 'admin-panel has-grip is-folded' : 'admin-panel has-grip'}>
      <button
        type="button"
        className="admin-grip"
        aria-expanded={!isFolded}
        aria-label={isFolded ? `관리 메뉴 펼치기 (${label})` : '관리 메뉴 내리기'}
        onClick={() => onFold(!isFolded)}
      >
        <i />
        <span aria-hidden="true">{label}</span>
      </button>
      {/* inert: 접혀 있는 동안엔 화면 밖 입력칸·단추에 초점이 가지 않게 */}
      <div className="admin-body" inert={isFolded}>
        {children}
      </div>
    </div>
  )
}

function useSwipeFold(sheetRef, enabled, folded, onFold) {
  const latest = useRef()
  latest.current = { folded, onFold }

  useEffect(() => {
    const el = sheetRef.current
    if (!el || !enabled) return
    let start = null // { x, y, t, base: 지금 내려가 있는 거리, canDrag }
    let dragging = false
    let dy = 0
    let recent = [] // 최근 손가락 위치 — 손을 떼는 순간의 빠르기를 재려고

    // 손가락을 따라 움직이던 것을 풀면, 접힘/펴짐 자리(App.css 의 .is-folded)로 미끄러져 간다
    const release = () => {
      el.style.transition = ''
      el.style.transform = ''
    }

    function onStart(e) {
      if (e.touches.length !== 1) return (start = null)
      const { clientX: x, clientY: y } = e.touches[0]
      // 판 안을 스크롤해 둔 상태면 스크롤이 먼저. 손잡이를 잡으면 언제든 움직인다
      const onGrip = !!e.target.closest?.('.admin-grip')
      start = {
        x,
        y,
        t: e.timeStamp,
        base: new DOMMatrix(getComputedStyle(el).transform).m42,
        canDrag: latest.current.folded || onGrip || el.scrollTop <= 0,
      }
      dragging = false
      dy = 0
      recent = []
    }

    function onMove(e) {
      if (!start) return
      if (e.touches.length !== 1) {
        start = null
        if (dragging) release()
        dragging = false
        return
      }
      const t = e.touches[0]
      dy = t.clientY - start.y
      recent = [...recent.filter((r) => e.timeStamp - r.t < 120), { y: dy, t: e.timeStamp }]
      if (!dragging) {
        const dx = t.clientX - start.x
        if (Math.max(Math.abs(dx), Math.abs(dy)) < START_MOVE) return
        const vertical = Math.abs(dy) > Math.abs(dx) // 옆으로 밀면 목록 쪽 넘기기에 맡긴다
        const right = latest.current.folded || dy > 0 // 펴져 있을 때 위로 밀면 판 안 스크롤에 맡긴다
        if (!start.canDrag || !vertical || !right) return (start = null)
        dragging = true
      }
      e.preventDefault() // 페이지 스크롤·당겨서 새로고침 대신 판을 움직인다
      el.style.transition = 'none'
      el.style.transform = `translateY(${Math.max(0, start.base + dy)}px)`
    }

    function onEnd(e) {
      if (!start || !dragging) return (start = null)
      const first = recent[0] ?? { y: 0, t: start.t }
      const speed = (dy - first.y) / Math.max(16, e.timeStamp - first.t)
      start = null
      dragging = false
      release()
      const { folded, onFold } = latest.current
      const way = folded ? -1 : 1 // 접혀 있으면 위로, 펴져 있으면 아래로 밀어야 한다
      const enough = dy * way > FOLD_DISTANCE || (speed * way > FOLD_SPEED && dy * way > 20)
      if (e.type === 'touchend' && enough) onFold(!folded)
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      release()
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [sheetRef, enabled])
}
