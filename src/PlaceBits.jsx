import { useEffect, useRef, useState } from 'react'
import { CATEGORY_COLORS, PLACES_PER_PAGE, categoryLabel, countByCategory } from './places.js'

// 장소 목록에 함께 쓰는 작은 조각들 (공개 시트·카드, 관리자 화면 공통)

// 분류 꼬리표 [식당]: 분류마다 다른 색
export function PlaceTag({ category }) {
  return (
    <span className="place-tag" style={{ '--tag': CATEGORY_COLORS[category] }}>
      {categoryLabel(category)}
    </span>
  )
}

// 장소 이름 + ↗. 이름 전체가 링크라서 이름이 길어 "…"으로 잘려도 누를 수 있고,
// ↗ 표시는 잘리는 칸 밖에 따로 두어서 늘 보인다.
export function PlaceName({ place, link = true }) {
  if (!link || !place.naver_url) return <span className="place-name">{place.name}</span>
  return (
    <a
      className="place-link"
      href={place.naver_url}
      target="_blank"
      rel="noopener noreferrer"
      title={`${place.name} (네이버 지도)`}
    >
      <span className="place-name">{place.name}</span>
      <span className="place-go" aria-label="네이버 지도에서 보기">
        ↗
      </span>
    </a>
  )
}

// 한 줄 평 (적었을 때만, 2026-12-19): 장소 줄 아래에 이름과 줄을 맞춰 작게 “…”
// 줄(li)에 className="has-memo" 를 붙여야 다음 줄로 내려간다 (src/App.css 의 .place-memo)
export function PlaceMemo({ memo }) {
  if (!memo) return null
  return <span className="place-memo">“{memo}”</span>
}

// 제목 옆 분류별 개수: ● 식당 3 ● 카페 2 …
export function CategoryCounts({ places }) {
  const counts = countByCategory(places)
  if (!counts.length) return null
  return (
    <span className="cat-counts">
      {counts.map(([c, n]) => (
        <span key={c} className="cat-count" style={{ '--tag': CATEGORY_COLORS[c] }}>
          {categoryLabel(c)} {n}
        </span>
      ))}
    </span>
  )
}

// 5개씩 쪽 나누기. resetKey(예: 지역 id)가 바뀌면 첫 쪽으로 돌아간다.
// 돌려주는 값: 지금 쪽에 보일 장소들, 쪽 넘김 버튼(필요 없으면 null), 특정 장소가 있는 쪽으로 가는 함수,
// listProps·page·slideClass: 목록(<ul>)에 붙이는 값 (<ul {...listProps} key={page} className={slideClass}>). 휴대폰에서 목록을 좌우로 쓸면 쪽이 넘어간다 (2026-12-16).
//   책장을 넘기듯 손가락을 따라 목록이 살짝 밀리고, 충분히 밀었다 놓으면 다음/이전 쪽이 옆에서 들어온다.
const SWIPE_PAGE = 48 // 이만큼(px) 넘게 옆으로 밀었다 놓으면 쪽을 넘긴다
const SWIPE_START = 10 // 처음 이만큼 움직인 방향으로 "옆으로 넘기기"인지 "위아래 스크롤"인지 정한다

export function usePages(items, resetKey) {
  const [page, setPage] = useState(0)
  const [slide, setSlide] = useState('') // 방금 넘긴 방향: 'from-right' | 'from-left' (들어오는 움직임)
  const drag = useRef(null)
  const tallest = useRef({ key: null, h: 0 }) // 이 지역(resetKey)에서 지금까지 본 쪽 중 가장 높은 목록 높이 (px)
  const pages = Math.max(1, Math.ceil(items.length / PLACES_PER_PAGE))
  useEffect(() => {
    setPage(0)
    setSlide('')
  }, [resetKey])
  const current = Math.min(page, pages - 1) // 지워서 쪽 수가 줄면 마지막 쪽으로
  const shown = items.slice(current * PLACES_PER_PAGE, (current + 1) * PLACES_PER_PAGE)
  const goTo = (index) => setPage(Math.floor(index / PLACES_PER_PAGE))
  const turn = (step) => {
    setSlide(step > 0 ? 'from-right' : 'from-left')
    setPage(current + step)
  }
  const pager =
    pages > 1 ? (
      <div className="pager">
        <button type="button" onClick={() => turn(-1)} disabled={current === 0} aria-label="이전 쪽">
          ‹
        </button>
        <span>
          {current + 1} / {pages}
        </span>
        <button type="button" onClick={() => turn(1)} disabled={current === pages - 1} aria-label="다음 쪽">
          ›
        </button>
      </div>
    ) : null

  // 쪽이 바뀌면 목록(<ul>)을 새로 그려서(key) 들어오는 움직임(slideClass)이 다시 재생되게
  const slideClass = slide ? `is-${slide}` : ''
  const listProps = {}
  if (pages > 1) {
    // 목록 높이 고정 (2026-12-16): 5곳 있는 쪽에서 1곳 있는 쪽으로 넘기면 시트가 쑥 줄어들어
    // 다른 도시로 넘어간 것처럼 보였다. 그래서 지금까지 본 가장 높은 쪽(보통 5줄 꽉 찬 첫 쪽)의 높이를
    // 기억해 두고, 짧은 쪽도 그 높이(min-height)를 유지한다. 빈 아래쪽은 그냥 비워 둔다.
    listProps.ref = (el) => {
      if (!el) return
      const t = tallest.current
      if (t.key !== resetKey) Object.assign(t, { key: resetKey, h: 0 }) // 다른 지역이면 새로 잰다
      el.style.minHeight = '' // 이 쪽 원래 높이를 재려고 잠깐 풀었다가
      let h = el.offsetHeight
      // 랜덤 Pick으로 덜 찬 마지막 쪽부터 열렸으면, 꽉 찬 쪽 높이를 줄 수로 어림한다
      if (!t.h && shown.length < PLACES_PER_PAGE) h = (h / shown.length) * PLACES_PER_PAGE
      t.h = Math.max(t.h, h)
      el.style.minHeight = `${t.h}px` // 가장 높았던 높이로 고정
    }
    listProps.onTouchStart = (e) => {
      if (e.touches.length !== 1) return (drag.current = null)
      const t = e.touches[0]
      drag.current = { x: t.clientX, y: t.clientY, dx: 0, side: false, el: e.currentTarget }
    }
    listProps.onTouchMove = (e) => {
      const d = drag.current
      if (!d) return
      const t = e.touches[0]
      const dx = t.clientX - d.x
      const dy = t.clientY - d.y
      if (!d.side) {
        if (Math.abs(dy) > SWIPE_START && Math.abs(dy) >= Math.abs(dx)) return (drag.current = null) // 위아래 = 스크롤·시트 닫기에 맡긴다
        if (Math.abs(dx) < SWIPE_START) return
        d.side = true
      }
      // 첫 쪽에서 오른쪽, 마지막 쪽에서 왼쪽으로 밀면 넘길 쪽이 없으니 고무줄처럼 조금만
      const edge = (dx > 0 && current === 0) || (dx < 0 && current === pages - 1)
      d.dx = dx
      d.el.style.transition = 'none'
      d.el.style.transform = `translateX(${dx * (edge ? 0.15 : 0.5)}px)`
    }
    listProps.onTouchEnd = () => {
      const d = drag.current
      drag.current = null
      if (!d?.side) return
      d.el.style.transition = 'transform 0.2s ease-out'
      d.el.style.transform = ''
      if (d.dx < -SWIPE_PAGE && current < pages - 1) turn(1)
      else if (d.dx > SWIPE_PAGE && current > 0) turn(-1)
    }
    listProps.onTouchCancel = listProps.onTouchEnd
  }
  return { shown, pager, goTo, listProps, page: current, slideClass }
}
