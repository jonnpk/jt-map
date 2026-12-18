import { useLayoutEffect, useRef } from 'react'
import SeoulMap from './SeoulMap.jsx'
import { GU_COLORS, isSeoulGu } from './seoulGu.js'
import { SEOUL_BOX_SUB } from './texts.js'

// 서울 팝업 (휴대폰. 짬뽕 모드 2026-12-16, 여행 모드도 2026-12-18 JONN 요청)
// 전국 지도에서 서울을 누르면 한 겹(뎁스) 더: 화면 위쪽에 서울을 크게 확대한 지도 팝업이 뜬다.
// 비유: 전국 지도 위에 서울만 비추는 돋보기를 하나 더 올려놓은 것.
//  - 처음엔 지도만 + "구를 눌러보세요"
//  - 팝업 지도에서 구를 누르면 팝업은 그대로 두고, 아래에서 그 구 시트가 올라온다
//    (짬뽕 = 그 구 짬뽕집, 여행 = 그 구 장소. 여행은 별점 대신 구마다 다른 색, 2026-12-18 JONN)
//    (시트는 팝업 아래 남은 자리까지만 올라와서 팝업 지도를 가리지 않는다: onBottom으로 팝업 아래 끝을 알려 준다)
//  - 닫기: 휴대폰 뒤로가기(시트가 있으면 시트 먼저), 팝업 바깥(어두운 곳) 누르기, 팝업 안 ✕ 버튼
//    (뒤로가기 처리는 App.jsx 의 useSeoulPopup)
// "서울 전체" 단추: 서울 시트 (짬뽕 = 서울 모든 구의 짬뽕집)
export default function SeoulPopup({ starMap, focusStars, pickedId, mode = 'jj', onPick, onShowAll, onClose, onBottom }) {
  const boxRef = useRef(null)

  // 팝업 아래 끝 위치를 App에 알려 준다 (시트 높이 한도). 화면이 돌아가거나 크기가 바뀌어도 다시 잰다.
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const report = () => onBottom?.(Math.round(el.getBoundingClientRect().bottom))
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => {
      ro.disconnect()
      onBottom?.(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const guPicked = isSeoulGu(pickedId)
  return (
    <>
      <div className="seoul-pop-backdrop" onClick={onClose} aria-hidden="true" />
      <section ref={boxRef} className="seoul-pop" role="dialog" aria-label={mode === 'jj' ? '서울 구별 짬뽕 지도' : '서울 확대 지도'}>
        <div className="seoul-pop-head">
          <h2 className="seoul-pop-title">
            서울 <small>{SEOUL_BOX_SUB[mode]}</small>
          </h2>
          <button
            type="button"
            className={pickedId && !guPicked ? 'seoul-pop-all is-on' : 'seoul-pop-all'}
            onClick={onShowAll}
          >
            서울 전체
          </button>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="서울 지도 닫기">
            ✕
          </button>
        </div>
        <SeoulMap
          starMap={starMap}
          focusStars={focusStars}
          pickedId={pickedId}
          onPick={onPick}
          colors={mode === 'jj' ? null : GU_COLORS}
        />
        <p className={pickedId ? 'seoul-pop-hint is-quiet' : 'seoul-pop-hint'}>
          {pickedId ? '다른 구를 눌러 바꿔보세요' : '구를 눌러보세요'}
        </p>
      </section>
    </>
  )
}
