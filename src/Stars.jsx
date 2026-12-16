import { STAR_MAX, scaleUnit } from './visitStatus.js'
import { BOWL_MAX, MINI_BOWL } from './jjamppong.js'

// 픽셀(도트) 모양 별 하나: 9×9 칸 중 '#' 자리를 칠한다. 갈무리 글꼴·도트 지도와 어울리게.
export const STAR_PIXELS = [
  '....#....',
  '...###...',
  '...###...',
  '#########',
  '.#######.',
  '..#####..',
  '..#####..',
  '.###.###.',
  '.##...##.',
]
const STAR_PATH = STAR_PIXELS.flatMap((row, y) =>
  [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')),
).join('')

function PixelStar() {
  return (
    <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">
      <path d={STAR_PATH} />
    </svg>
  )
}

// 짬뽕 점수: 그릇 3칸 중 몇 칸이 빨간지 (예: 2개 = 빨간 그릇 2 + 빈 그릇 1).
// 빈 그릇 칸이 늘 같이 보여서 "3개가 최고"라는 게 바로 보인다. 그림은 진행 바의 작은 그릇(MINI_BOWL)과 같다.
const BOWL_PATH = MINI_BOWL.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join('')
export function BowlPixel() {
  return (
    <svg viewBox={`0 0 ${MINI_BOWL[0].length} ${MINI_BOWL.length}`} shapeRendering="crispEdges" aria-hidden="true">
      <path d={BOWL_PATH} />
    </svg>
  )
}
// color: 칠한 그릇 색 (기본은 가장 밝은 빨강, 범례에서는 그 단계의 지도 색)
export function Bowls({ value, size = 13, className = '', color }) {
  return (
    <span className={`bowls ${className}`} style={{ '--bowl': `${size}px`, ...(color && { '--bowl-on': color }) }} role="img" aria-label={`그릇 ${value}개 (${BOWL_MAX}개 중)`}>
      {Array.from({ length: BOWL_MAX }, (_, i) => (
        <span key={i} className={i < value ? 'bowl is-on' : 'bowl'}>
          <BowlPixel />
        </span>
      ))}
    </span>
  )
}

// 별점 보여주기: ★★★★☆ 처럼 5개, 반 개는 별의 왼쪽 절반만 칠한다.
// 빈 별 위에 칠한 별을 겹쳐 놓고, 칠한 별을 0% / 50% / 100% 폭으로 잘라서 보여주는 방식.
// 짬뽕 모드(그릇 단위 색 묶음을 끼웠을 때)에서는 같은 자리에 그릇 1 ~ 3개를 보여준다.
export default function Stars({ value, size = 13, className = '' }) {
  if (scaleUnit() === 'bowl') return <Bowls value={value} size={size} className={className} />
  return (
    <span
      className={`stars ${className}`}
      style={{ '--star': `${size}px` }}
      role="img"
      aria-label={`별 ${value} (5개 중)`}
    >
      {Array.from({ length: STAR_MAX }, (_, i) => {
        const fill = Math.max(0, Math.min(1, value - i)) // 이 별을 얼마나 칠할지: 0, 0.5, 1
        return (
          <span key={i} className="star">
            <PixelStar />
            {fill > 0 && (
              <span className="star-fill" style={{ width: `${fill * 100}%` }}>
                <PixelStar />
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}

export { PixelStar }
