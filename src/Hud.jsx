import { STATUSES, statusOf } from './visitStatus.js'

const HP_CELLS = 32 // 진행 바 칸 수

// 화면 위에 떠 있는 정보: 로고, "43 / 161" 큰 숫자, 칸 진행 바, 범례.
// PC에서는 왼쪽 위 카드 + 왼쪽 아래 범례 카드, 휴대폰에서는 위쪽 한 줄 + 아래쪽 한 줄 (CSS가 바꿔 준다).
export default function Hud({ regionIds, statusMap }) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, 0]))
  if (regionIds) for (const id of regionIds) counts[statusOf(statusMap, id)] += 1

  const total = regionIds?.length ?? 0
  const visited = total - counts.none
  const percent = total ? Math.round((visited / total) * 100) : 0

  // 게임 체력바처럼 칸으로 나눈 진행 바: 칸마다 가장 가까운 상태 색을 칠한다.
  const cells = []
  let acc = 0
  let k = 0
  for (let j = 0; j < HP_CELLS && total; j++) {
    const t = ((j + 0.5) / HP_CELLS) * total
    while (k < STATUSES.length - 1 && acc + counts[STATUSES[k].key] < t) {
      acc += counts[STATUSES[k].key]
      k += 1
    }
    cells.push(STATUSES[k].key)
  }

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
              <span className="hud-pct-inline"> · {percent}%</span>
            </p>
            <p className="hud-pct">
              시·군 방문 · <b>{percent}%</b>
            </p>
            <div className="hp" aria-hidden="true">
              {cells.map((key, j) => (
                <i key={j} className={`hp-${key}`} />
              ))}
            </div>
          </>
        )}
      </header>

      {total > 0 && (
        <aside className="hud-legend" aria-label="범례">
          <ul>
            {STATUSES.map((s) => (
              <li key={s.key}>
                <span className={`dot dot-${s.key}`} />
                <span className="legend-long">{s.label}</span>
                <span className="legend-short">{s.short}</span>
                <span className="legend-count">{counts[s.key]}</span>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </>
  )
}
