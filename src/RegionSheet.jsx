import { starText } from './visitStatus.js'
import PlaceList from './PlaceList.jsx'
import Stars from './Stars.jsx'
import { CategoryCounts } from './PlaceBits.jsx'
import { PLACES_TITLE } from './texts.js'

// 지역을 골랐을 때 나오는 정보 판: 이름, 별점(안 가봄), 기억에 남는 장소(JONN's Pick).
// - 휴대폰(card = false): 아래에서 올라오는 시트
// - PC(card = true): 클릭하면 오른쪽 아래에 떠 있는 카드 (툴팁과 달리 링크를 누를 수 있다)
// ref: 화면 아래를 얼마나 가리는지 App이 재려고 붙인다.
export default function RegionSheet({ region, stars, places, card = false, onClose, ref }) {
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
      {stars ? (
        <p className="sheet-status">
          <Stars value={stars} size={18} />
          <b>{starText(stars)}</b>
        </p>
      ) : (
        <p className="sheet-status status-none">안 가봄</p>
      )}
      {places?.length > 0 && (
        <div className="sheet-places">
          <h3 className="places-title">
            {PLACES_TITLE} <b>{places.length}</b>
            <CategoryCounts places={places} />
          </h3>
          <PlaceList places={places} links resetKey={region.id} />
        </div>
      )}
    </section>
  )
}
