import { useRef } from 'react'
import { colorOf, glows, levelMax, levels, scaleUnit } from './visitStatus.js'
import { Bowls } from './Stars.jsx'

const RAIL_DOTS = 6 // 가로 막대의 가장 긴 점 수 (지역이 가장 많은 별점)
const MOVE = 6 // 손가락이 이만큼(px) 넘게 움직이면 "누르기"가 아니라 "쓸기"

// 휴대폰 별점 범례 (2026-12-16 JONN이 B안으로 결정): 지도 왼쪽 가운데에 세로 한 줄.
// 엘리베이터 층 버튼처럼 위가 5, 아래가 0.5. 점 하나를 눌러도 되고, 손가락을 대고 위아래로 쓸면
// 지나가는 별점마다 지도가 바로 바뀐다. 점 오른쪽 가로 막대 길이 = 그 별점인 지역 수.
// 막대는 1점 = 1곳이 아니라 비율: 지역이 가장 많은 별점이 RAIL_DOTS개, 나머지는 그만큼 짧게 (1곳 이상이면 최소 1개).
// 그래서 지역이 많아져도 막대가 지도를 침범하지 않는다. 정확한 수는 고른 줄 끝에 "12곳"으로.
export default function LegendRail({ byStars, focusStars, onFocusStars, levelName }) {
  const railRef = useRef(null)
  const drag = useRef(null)
  const HIGH_FIRST = [...levels()].reverse() // 위가 5, 아래가 0.5 (짬뽕은 위가 그릇 3개, 아래가 1개)
  const bowls = scaleUnit() === 'bowl'
  const max = Math.max(0, ...HIGH_FIRST.map((s) => byStars[s]))
  const dotsOf = (n) => (n && max ? Math.max(1, Math.round((n / max) * RAIL_DOTS)) : 0)

  // 손가락 높이 → 몇 번째 줄인지 → 별점
  const starAt = (y) => {
    const box = railRef.current.getBoundingClientRect()
    const i = Math.floor(((y - box.top) / box.height) * HIGH_FIRST.length)
    return HIGH_FIRST[Math.max(0, Math.min(HIGH_FIRST.length - 1, i))]
  }

  function down(e) {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, moved: false, start: focusStars }
  }
  function move(e) {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.abs(e.clientY - d.y) < MOVE) return
    d.moved = true
    const s = starAt(e.clientY)
    // 0곳인 별점은 건너뛴다 (지나가도 지도가 깜깜해지지 않게)
    if (byStars[s] && s !== focusStars) {
      onFocusStars(s)
      navigator.vibrate?.(5) // 안드로이드: 칸을 지날 때 톡 (아이폰은 지원 안 함)
    }
  }
  function up(e) {
    const d = drag.current
    drag.current = null
    if (!d || d.moved) return
    // 그냥 눌렀으면: 그 별점 켜기, 켜진 별점을 다시 누르면 끄기
    const s = starAt(e.clientY)
    if (!byStars[s]) return
    onFocusStars(s === d.start ? 0 : s)
  }

  return (
    <div className="legend-rail" aria-label="별점별 지역 수">
      {/* 위아래 끝 숫자: 여행만. 짬뽕은 줄마다 그릇 그림이라 필요 없다 */}
      {!bowls && <span className="rail-end">{levelMax()}</span>}
      <div
        ref={railRef}
        className={focusStars ? 'rail-rows has-focus' : 'rail-rows'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => (drag.current = null)}
      >
        {HIGH_FIRST.map((s) => {
          const n = byStars[s]
          const on = focusStars === s
          return (
            <div key={s} className={`rail-row${on ? ' is-on' : ''}${n ? '' : ' is-zero'}`} aria-label={`${levelName(s)}: ${n}곳`}>
              {bowls ? (
                // 그릇 그림 아래에 단계 이름 (맛집 · 찐맛집 · 인생짬뽕). 옆이 아니라 아래라서 막대가 지도 쪽으로 밀리지 않는다
                <span className="rail-level">
                  <Bowls value={s} size={8} color={colorOf(s)} className={glows(s) || on ? 'rail-bowls is-glow' : 'rail-bowls'} />
                  <span className="rail-name">{levelName(s)}</span>
                </span>
              ) : (
                <i className="dot" style={{ background: colorOf(s), boxShadow: glows(s) || on ? 'var(--glow)' : undefined }} />
              )}
              <span className="rail-bar" aria-hidden="true">
                {Array.from({ length: dotsOf(n) }, (_, k) => (
                  <i key={k} style={{ background: colorOf(s) }} />
                ))}
              </span>
              {on && <em className="rail-count">{n}곳</em>}
            </div>
          )
        })}
      </div>
      {!bowls && <span className="rail-end">{HIGH_FIRST.at(-1)}</span>}
    </div>
  )
}
