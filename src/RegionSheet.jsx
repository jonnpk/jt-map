import { useCallback, useRef } from 'react'
import useSwipeDown from './useSwipeDown.js'
import { starText } from './visitStatus.js'
import PlaceList from './PlaceList.jsx'
import Stars from './Stars.jsx'
import { CategoryCounts } from './PlaceBits.jsx'
import { PLACES_TITLE } from './texts.js'
import { ShopList } from './JjBits.jsx'
import { bowlName } from './jjamppong.js'
import CityShare from './CityShare.jsx'
import { SEOUL_ID } from './seoulGu.js'
import { TipSheetLine } from './TipDialog.jsx'

// 지역을 골랐을 때 나오는 정보 판: 이름, 별점(안 가봄), 기억에 남는 장소(JONN's Pick).
// - 휴대폰(card = false): 아래에서 올라오는 시트
// - PC(card = true): 클릭하면 오른쪽 아래에 떠 있는 카드 (툴팁과 달리 링크를 누를 수 있다)
// ref: 화면 아래를 얼마나 가리는지 App이 재려고 붙인다.
// focusPlaceId: 랜덤 Pick으로 고른 장소. 목록에서 그 장소가 있는 쪽을 펴고 라임색으로 강조한다.
// shops: 짬뽕 모드(시안)일 때 이 지역 짬뽕집들. 있으면 장소 대신 짬뽕 기록을 보여준다.
// overPopup: 휴대폰 서울 팝업(src/SeoulPopup.jsx)이 떠 있을 때 팝업 아래 끝 위치(px).
//            시트를 팝업 위에 겹쳐 올리되, 팝업 지도를 가리지 않게 그 아래까지만 올라온다.
// onTip: 공개 화면 맨 아래 "○○에 다른 짬뽕 맛집 아세요? [제보하기]"(짬뽕) / "○○에 가면 꼭 가볼 곳 아세요? [추천하기]"(여행) 줄 (src/TipDialog.jsx)
export default function RegionSheet({ region, stars, starMap, places, focusPlaceId, card = false, onClose, ref, shops, overPopup = 0, onTip }) {
  const jj = !!shops
  const sheetRef = useRef(null)
  useSwipeDown(card ? null : sheetRef, onClose)
  // 시트 하나에 이름표(ref) 두 개: App이 높이를 재는 것 + 쓸어내리기용
  const setRefs = useCallback(
    (el) => {
      sheetRef.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )
  return (
    <section
      ref={setRefs}
      className={`sheet${card ? ' sheet-card' : ''}${overPopup ? ' over-popup' : ''}`}
      style={overPopup ? { maxHeight: `calc(100dvh - ${overPopup + 10}px)` } : undefined}
      aria-label={`${region.label} 정보`}
    >
      <div className="sheet-handle" />
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title">{region.label}</h2>
          {region.sido && <p className="sheet-sub">{region.sido}</p>}
        </div>
        <div className="sheet-actions">
          {/* 가본(먹어본) 도시만 공유: 도시 링크 + 도시 카드 그림 (CityShare.jsx) */}
          {stars > 0 && <CityShare region={region} stars={stars} starMap={starMap} places={places} shops={shops} jj={jj} />}
          <button className="sheet-close" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
      </div>
      {/* 여행 모드 서울 구는 별점이 없다 (별점은 서울 하나, 2026-12-18 JONN) */}
      {!jj && region.gu ? null : stars ? (
        <p className="sheet-status">
          {jj && <span className="jj-best-word">최고</span>}
          <Stars value={stars} size={18} />
          {jj ? <b>{bowlName(stars)}</b> : <b>{starText(stars)}</b>}
          {jj && <span className="jj-bowls">짬뽕집 {shops.length}곳</span>}
        </p>
      ) : (
        <p className="sheet-status status-none">{jj ? '아직 안 먹어봄' : '안 가봄'}</p>
      )}
      {jj && shops.length > 0 && (
        <div className="sheet-places">
          <h3 className="places-title">
            짬뽕 기록 <b>{shops.length}</b>
          </h3>
          <ShopList shops={shops} resetKey={region.id} focusId={focusPlaceId} showGu={region.id === SEOUL_ID} />
        </div>
      )}
      {!jj && places?.length > 0 && (
        <div className="sheet-places">
          <h3 className="places-title">
            {PLACES_TITLE} <b>{places.length}</b>
            <CategoryCounts places={places} />
          </h3>
          <PlaceList places={places} links resetKey={region.id} focusId={focusPlaceId} showGu={region.id === SEOUL_ID} />
        </div>
      )}
      {onTip && (
        <TipSheetLine
          region={region}
          kind={jj ? 'jj' : 'travel'}
          seen={jj ? shops.length > 0 : region.gu ? places?.length > 0 : stars > 0}
          onTip={onTip}
        />
      )}
    </section>
  )
}
