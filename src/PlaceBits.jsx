import { useEffect, useState } from 'react'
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
// 돌려주는 값: 지금 쪽에 보일 장소들, 쪽 넘김 버튼(필요 없으면 null), 특정 장소가 있는 쪽으로 가는 함수
export function usePages(items, resetKey) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(items.length / PLACES_PER_PAGE))
  useEffect(() => setPage(0), [resetKey])
  const current = Math.min(page, pages - 1) // 지워서 쪽 수가 줄면 마지막 쪽으로
  const shown = items.slice(current * PLACES_PER_PAGE, (current + 1) * PLACES_PER_PAGE)
  const goTo = (index) => setPage(Math.floor(index / PLACES_PER_PAGE))
  const pager =
    pages > 1 ? (
      <div className="pager">
        <button type="button" onClick={() => setPage(current - 1)} disabled={current === 0} aria-label="이전 쪽">
          ‹
        </button>
        <span>
          {current + 1} / {pages}
        </span>
        <button
          type="button"
          onClick={() => setPage(current + 1)}
          disabled={current === pages - 1}
          aria-label="다음 쪽"
        >
          ›
        </button>
      </div>
    ) : null
  return { shown, pager, goTo }
}
