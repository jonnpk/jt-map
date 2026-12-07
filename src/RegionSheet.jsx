import { STATUS_BY_KEY } from './visitStatus.js'
import PlaceList from './PlaceList.jsx'

// 지역을 골랐을 때 나오는 정보 판: 이름, 방문 상태, 인상적인 장소.
// - 휴대폰(card = false): 아래에서 올라오는 시트
// - PC(card = true): 클릭하면 오른쪽 아래에 떠 있는 카드 (툴팁과 달리 링크를 누를 수 있다)
// ref: 화면 아래를 얼마나 가리는지 App이 재려고 붙인다.
export default function RegionSheet({ region, statusKey, places, card = false, onClose, ref }) {
  const status = STATUS_BY_KEY[statusKey]
  return (
    <section ref={ref} className={card ? 'sheet sheet-card' : 'sheet'} aria-label={`${region.label} 정보`}>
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
      {places?.length > 0 && (
        <div className="sheet-places">
          <h3 className="places-title">인상적인 장소</h3>
          <PlaceList places={places} links />
        </div>
      )}
    </section>
  )
}
