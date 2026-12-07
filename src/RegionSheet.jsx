import { STATUS_BY_KEY } from './visitStatus.js'

// 휴대폰에서 지역을 탭하면 아래에서 올라오는 시트.
// (7단계에서 이 안에 "인상적인 장소" 목록이 들어올 예정)
export default function RegionSheet({ region, statusKey, onClose }) {
  const status = STATUS_BY_KEY[statusKey]
  return (
    <section className="sheet" aria-label={`${region.label} 정보`}>
      <div className="sheet-handle" />
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title">{region.label}</h2>
          {region.sido && <p className="sheet-sub">{region.sido}</p>}
        </div>
        <button className="sheet-close" onClick={onClose} aria-label="닫기">
          ✕
        </button>
      </div>
      <p className={`sheet-status status-${status.key}`}>
        <span className="level" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <i key={n} className={n <= status.level ? `dot dot-${status.key}` : 'dot dot-empty'} />
          ))}
        </span>
        {status.label}
      </p>
    </section>
  )
}
