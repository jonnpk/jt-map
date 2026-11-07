import { STATUSES, statusOf } from './visitStatus.js'

// "전국 N곳 중 M곳 방문" 통계와 상태별 색 범례
export default function Legend({ regionIds, statusMap }) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, 0]))
  for (const id of regionIds) counts[statusOf(statusMap, id)] += 1

  const total = regionIds.length
  const visited = total - counts.none
  const percent = Math.round((visited / total) * 100)

  return (
    <div className="legend-block">
      <p className="stat">
        전국 {total}곳 중 <strong>{visited}곳</strong> 방문
        <span className="stat-percent"> ({percent}%)</span>
      </p>
      <ul className="legend">
        {STATUSES.map((s) => (
          <li key={s.key}>
            <span className="swatch" style={{ background: s.color }} />
            {s.label}
            <span className="legend-count">{counts[s.key]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
