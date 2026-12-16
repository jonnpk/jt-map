import { STAR_MAX } from './visitStatus.js'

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

// 별점 보여주기: ★★★★☆ 처럼 5개, 반 개는 별의 왼쪽 절반만 칠한다.
// 빈 별 위에 칠한 별을 겹쳐 놓고, 칠한 별을 0% / 50% / 100% 폭으로 잘라서 보여주는 방식.
export default function Stars({ value, size = 13, className = '' }) {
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
