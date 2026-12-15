import { usePages } from './PlaceBits.jsx'
import { SOUP_COLORS } from './jjamppong.js'
import { starText } from './visitStatus.js'

// 짬뽕 모드(시안)에 쓰는 작은 조각들: 도트 아이콘, 모드 스위치, 짬뽕집 목록.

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

export const BowlIcon = (p) => <Pixel rows={BOWL} {...p} />

// 진행 바 한 칸 = 작은 그릇 (7×5칸)
const MINI_BOWL = ['#######', '#######', '.#####.', '..###..', '.#####.']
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

export function SoupTag({ soup }) {
  return (
    <span className="place-tag jj-soup" style={{ '--tag': SOUP_COLORS[soup] }}>
      {soup === '기타' ? '기타' : `${soup} 국물`}
    </span>
  )
}

// 한 지역의 짬뽕집 목록 (시트·카드). compact = 툴팁용 한 줄 요약
export function ShopList({ shops, compact = false, resetKey, focusId }) {
  const { shown, pager } = usePages(shops ?? [], resetKey)
  if (!shops?.length) return null
  if (compact)
    return (
      <ul className="places jj-shops is-compact">
        {shops.slice(0, 4).map((s) => (
          <li key={s.id}>
            <SoupTag soup={s.soup} />
            {s.best && <CrownIcon className="jj-crown" />}
            <span className="place-name">{s.name}</span>
            <b className="jj-score">{starText(s.score)}</b>
          </li>
        ))}
        {shops.length > 4 && <li className="places-more">외 {shops.length - 4}곳</li>}
      </ul>
    )
  return (
    <>
      <ul className="places jj-shops">
        {shown.map((s) => (
          <li key={s.id} className={s.id === focusId ? 'is-pick' : undefined}>
            <div className="jj-line">
              <SoupTag soup={s.soup} />
              <a className="place-link" href={s.naver_url} target="_blank" rel="noopener noreferrer">
                {s.best && <CrownIcon className="jj-crown" />}
                <span className="place-name">{s.name}</span>
                <span className="place-go">↗</span>
              </a>
              {s.best && <span className="jj-life">인생 짬뽕</span>}
              <b className="jj-score">{starText(s.score)}</b>
            </div>
            <div className="jj-detail">
              <Spicy value={s.spicy} />
              <span>
                불맛 <em>{starText(s.fire)}</em>
              </span>
              <span>
                면 <em>{starText(s.noodle)}</em>
              </span>
              {s.memo && <span className="jj-memo">“{s.memo}”</span>}
            </div>
          </li>
        ))}
      </ul>
      {pager}
    </>
  )
}
