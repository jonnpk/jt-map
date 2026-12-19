import { useEffect } from 'react'
import { PlaceMemo, PlaceName, PlaceTag, usePages } from './PlaceBits.jsx'
import { SEOUL_GU } from './seoulGu.js'

// 한 지역의 장소 목록. 모바일 시트, PC 카드, PC 툴팁이 함께 쓴다.
// - links = true  : 이름을 누르면 네이버 지도가 새 탭으로 열린다 (시트·카드). 5개씩 쪽을 나눈다.
// - links = false : 이름만 보여준다 (툴팁은 마우스를 따라다녀서 누를 수 없으니까)
// - max : 이 개수까지만 보여주고 나머지는 "외 N곳"으로 줄인다 (툴팁)
// - resetKey : 바뀌면 첫 쪽으로 (지역 id)
// - focusId : 랜덤 Pick으로 고른 장소. 그 장소가 있는 쪽을 펴고, 이름 앞에 라임 ▶ 표시
// - showGu : 서울 전체 목록이면 구에 적은 장소마다 구 이름을 붙인다 (src/seoulGu.js)
// 한 줄 평(memo)은 시트·카드(links)에서만 이름 아래에 보여준다. 툴팁은 짧게 이름만.
export default function PlaceList({ places, links = false, max = Infinity, resetKey, focusId, showGu = false }) {
  const { shown: paged, pager, goTo, listProps, page, slideClass } = usePages(places ?? [], resetKey)
  useEffect(() => {
    const i = focusId ? (places ?? []).findIndex((p) => p.id === focusId) : -1
    if (i >= 0) goTo(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, resetKey])
  if (!places?.length) return null
  const shown = links ? paged : places.slice(0, max)
  const rest = links ? 0 : places.length - shown.length

  return (
    <>
      {/* 휴대폰: 목록을 좌우로 쓸면 쪽이 넘어간다 (시트·카드에서만, 툴팁은 쪽이 없다) */}
      <ul {...(links ? listProps : {})} key={links ? page : 0} className={links && slideClass ? `places ${slideClass}` : 'places'}>
        {shown.map((p) => (
          <li key={p.id} className={[p.id === focusId && 'is-pick', links && p.memo && 'has-memo'].filter(Boolean).join(' ') || undefined}>
            <PlaceTag category={p.category} />
            <PlaceName place={p} link={links} />
            {showGu && SEOUL_GU[p.region_id] && <span className="jj-gu place-gu">{SEOUL_GU[p.region_id]}</span>}
            {/* 방문자 추천으로 오른 장소: "🙌 @아이디 제보" (2026-12-17, 짬뽕집과 같은 보상) */}
            {links && p.tipped_by && (
              <span className="place-tipper">
                <span aria-hidden="true">🙌 </span>
                {p.tipped_by}
              </span>
            )}
            {links && <PlaceMemo memo={p.memo} />}
          </li>
        ))}
        {rest > 0 && <li className="places-more">외 {rest}곳</li>}
      </ul>
      {links && pager}
    </>
  )
}
