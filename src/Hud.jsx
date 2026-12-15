import { BOARD, NONE_COLOR, STAR_VALUES, colorOf, hpCells, summarize } from './visitStatus.js'
import { VISIT_RATE_LABEL } from './texts.js'
import Rider from './Rider.jsx'

const HP_CELLS = 32 // 진행 바 칸 수

// 화면 위에 떠 있는 정보: 로고, "43 / 161" 큰 숫자, 여정(가본 비율), 칸 진행 바, 지역 검색, 범례.
// PC에서는 왼쪽 위 카드 + 왼쪽 아래 범례 카드, 휴대폰에서는 위쪽 + 아래쪽 한 줄 (CSS가 바꿔 준다).
// search: 지역 검색칸 (App이 넘겨준다). 카드 맨 아래에 붙는다.
// rider: 슈퍼커브 탄 JONN 애니메이션을 보여줄지 (공개 화면에서만). 범례 카드 위에 올라타 있다.
export default function Hud({ regionIds, starMap, search, rider = false }) {
  const { total, visited, none, percent, byStars } = summarize(starMap, regionIds)
  const cells = hpCells(starMap, regionIds, HP_CELLS)

  return (
    <>
      <header className="hud-top">
        <div className="hud-brand">
          <span className="logo">
            JT<i>·</i>MAP
          </span>
          <span className="hud-sub">JONN이 다녀온 대한민국</span>
        </div>
        {total > 0 && (
          <>
            <p className="hud-stat">
              <strong className="hud-big">{visited}</strong>
              <span className="hud-of"> / {total}</span>
              <span className="hud-pct-inline">
                {' '}
                · {VISIT_RATE_LABEL} {percent}%
              </span>
            </p>
            <p className="hud-pct">
              {VISIT_RATE_LABEL} <b>{percent}%</b>
            </p>
            <div className="hp" aria-hidden="true">
              {cells.map((s, j) => (
                <i key={j} style={{ background: colorOf(s) }} />
              ))}
            </div>
          </>
        )}
        {search}
      </header>

      {total > 0 && (
        <aside className="hud-legend" aria-label="범례">
          {rider && <Rider />}
          {/* 별점 색 10칸, 점 아래에 그 별점인 지역 수 */}
          <div className="legend-scale">
            <span className="legend-star-word">별점</span>
            <span className="legend-end">0.5</span>
            <span className="legend-dots">
              {STAR_VALUES.map((s) => (
                <span key={s} className="legend-col" title={`별 ${s}점: ${byStars[s]}곳`}>
                  <i
                    className="dot"
                    style={{ background: colorOf(s), boxShadow: s >= BOARD.glowFrom ? 'var(--glow)' : undefined }}
                  />
                  <em className={byStars[s] ? undefined : 'is-zero'}>{byStars[s]}</em>
                </span>
              ))}
            </span>
            <span className="legend-end">5</span>
          </div>
          <ul>
            <li>
              <span className="dot" style={{ background: NONE_COLOR }} />
              <span>안 가봄</span>
              <span className="legend-count">{none}</span>
            </li>
          </ul>
        </aside>
      )}
    </>
  )
}
