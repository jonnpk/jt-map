import { usePages } from './PlaceBits.jsx'
import { SOUP_COLORS } from './jjamppong.js'
import { starText } from './visitStatus.js'
import { SEOUL_GU } from './seoulGu.js'

// 짬뽕 모드에 쓰는 작은 조각들: 도트 아이콘, 모드 스위치, 짬뽕집 목록 (공개 화면·관리자 화면 공통).

// 글자 그림 → 도트 아이콘 ('#' 자리를 칠한다. 별 아이콘(Stars.jsx)과 같은 방식)
function Pixel({ rows, className }) {
  const w = rows[0].length
  const d = rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  return (
    <svg className={className} viewBox={`0 0 ${w} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

// 김 나는 짬뽕 그릇
const BOWL = [
  '..#..#..#..',
  '.#..#..#...',
  '..#..#..#..',
  '...........',
  '###########',
  '###########',
  '.#########.',
  '..#######..',
  '...#####...',
]
// 고추
const CHILI = [
  '.....##',
  '....##.',
  '..####.',
  '.#####.',
  '#####..',
  '####...',
  '.##....',
]
// 왕관 (인생 짬뽕)
const CROWN = [
  '#...#...#',
  '##.###.##',
  '#########',
  '#########',
  '.#######.',
]

export const ChiliIcon = (p) => <Pixel rows={CHILI} {...p} />
export const BowlIcon = (p) => <Pixel rows={BOWL} {...p} />

// 진행 바 한 칸 = 작은 그릇 (7×5칸)
export const MINI_BOWL = ['#######', '#######', '.#####.', '..###..', '.#####.']
export const MiniBowl = ({ color }) => (
  <span className="mini-bowl" style={{ fill: color }}>
    <Pixel rows={MINI_BOWL} />
  </span>
)
export const CrownIcon = (p) => <Pixel rows={CROWN} {...p} />

// 로고 옆 모드 스위치: [● 여행 | 🍜 짬뽕]
// 버튼 두 칸짜리 스위치. 켜진 칸은 자기 색(라임 / 빨강)으로 빛난다.
export function ModeSwitch({ mode, onMode }) {
  return (
    <span className="mode-switch" role="group" aria-label="지도 모드">
      <button type="button" className="mode-btn mode-travel" aria-pressed={mode === 'travel'} onClick={() => onMode('travel')}>
        <i className="mode-dot" />
        여행
      </button>
      <button type="button" className="mode-btn mode-jj" aria-pressed={mode === 'jj'} onClick={() => onMode('jj')}>
        <BowlIcon className="mode-bowl" />
        짬뽕
      </button>
    </span>
  )
}

// 맵기: 고추 5개 중 몇 개가 빨간지
export function Spicy({ value }) {
  return (
    <span className="jj-spicy" aria-label={`맵기 ${value} / 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Pixel key={i} rows={CHILI} className={i < value ? 'on' : undefined} />
      ))}
    </span>
  )
}

// 국물 꼬리표. 국물을 안 적은 집은 흐린 [짬뽕] 꼬리표 (이름 줄이 가지런하게)
export function SoupTag({ soup }) {
  if (!soup) return <span className="place-tag jj-soup is-empty">짬뽕</span>
  return (
    <span className="place-tag jj-soup" style={{ '--tag': SOUP_COLORS[soup] }}>
      {soup === '기타' ? '기타' : `${soup} 국물`}
    </span>
  )
}

// 이름 (+ 네이버 지도 링크). 링크가 없으면 글자만
function ShopName({ shop }) {
  const inner = (
    <>
      {shop.best && <CrownIcon className="jj-crown" />}
      <span className="place-name">{shop.name}</span>
    </>
  )
  if (!shop.naver_url) return <span className="place-link">{inner}</span>
  return (
    <a className="place-link" href={shop.naver_url} target="_blank" rel="noopener noreferrer" title={`${shop.name} (네이버 지도)`}>
      {inner}
      <span className="place-go" aria-label="네이버 지도에서 보기">
        ↗
      </span>
    </a>
  )
}

// 맵기·불맛·면·한 줄 평 (적은 것만)
// gu: 서울 카드에서는 가게가 있는 구 이름도 맨 앞에 (src/seoulGu.js)
export function ShopDetail({ shop, gu = null }) {
  const has = gu || shop.spicy || shop.fire || shop.noodle || shop.memo
  if (!has) return null
  return (
    <div className="jj-detail">
      {gu && <span className="jj-gu">{gu}</span>}
      {shop.spicy > 0 && <Spicy value={shop.spicy} />}
      {shop.fire > 0 && (
        <span>
          불맛 <em>{starText(Number(shop.fire))}</em>
        </span>
      )}
      {shop.noodle > 0 && (
        <span>
          면 <em>{starText(Number(shop.noodle))}</em>
        </span>
      )}
      {shop.memo && <span className="jj-memo">“{shop.memo}”</span>}
    </div>
  )
}

// 한 지역의 짬뽕집 목록 (시트·카드). compact = 툴팁용 한 줄 요약
// showGu: 서울 전체 목록이면 가게마다 구 이름을 붙인다
export function ShopList({ shops, compact = false, resetKey, focusId, showGu = false }) {
  const guOf = (s) => (showGu ? (SEOUL_GU[s.region_id] ?? null) : null)
  const { shown, pager, listProps, page, slideClass } = usePages(shops ?? [], resetKey)
  if (!shops?.length) return null
  if (compact)
    return (
      <ul className="places jj-shops is-compact">
        {shops.slice(0, 4).map((s) => (
          <li key={s.id}>
            <SoupTag soup={s.soup} />
            {s.best && <CrownIcon className="jj-crown" />}
            <span className="place-name">{s.name}</span>
            {guOf(s) && <span className="jj-gu">{guOf(s)}</span>}
            <b className="jj-score">{starText(Number(s.score))}</b>
          </li>
        ))}
        {shops.length > 4 && <li className="places-more">외 {shops.length - 4}곳</li>}
      </ul>
    )
  return (
    <>
      <ul {...listProps} key={page} className={slideClass ? `places jj-shops ${slideClass}` : 'places jj-shops'}>
        {shown.map((s) => (
          <li key={s.id} className={s.id === focusId ? 'is-pick' : undefined}>
            <div className="jj-line">
              <SoupTag soup={s.soup} />
              <ShopName shop={s} />
              {s.best && <span className="jj-life">인생 짬뽕</span>}
              <b className="jj-score">{starText(Number(s.score))}</b>
            </div>
            <ShopDetail shop={s} gu={guOf(s)} />
          </li>
        ))}
      </ul>
      {pager}
    </>
  )
}
