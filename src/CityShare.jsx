import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SharePanel from './SharePanel.jsx'
import { ShareIcon, ShareShell } from './ShareButton.jsx'
import { cityUrl, readableUrl } from './cityLink.js'
import { starText } from './visitStatus.js'
import { bowlText } from './jjamppong.js'

// 도시 정보(휴대폰 시트·PC 카드) 제목 옆의 공유 버튼.
// 누르면 창이 열리고 두 가지로 나눌 수 있다:
//  1) 도시 링크: www.jt-map.com/?city=속초시 — 받은 사람이 열면 이 도시 정보가 바로 펼쳐진다 (책갈피를 꽂아 건네는 것처럼).
//     휴대폰은 공유 창(카톡·인스타 DM 등), PC는 클립보드에 복사.
//     카톡에 붙이면 미리보기 카드에 도시 이름과 별점이 나온다 (api/city.js).
//  2) 도시 카드 그림: 피드 4:5 · 스토리 9:16 (src/shareImage.js 의 drawCity)
// 짬뽕 모드에서 누르면 짬뽕 링크(?mode=jj&city=…)와 짬뽕 기록 그림.
export default function CityShare({ region, stars, starMap, places, shops, jj }) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef(null)
  function close() {
    setOpen(false)
    buttonRef.current?.focus()
  }
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="share-open sheet-share"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${region.label} 공유하기`}
        title={`${region.label} 공유하기`}
      >
        <ShareIcon />
        <span className="share-open-word">공유</span>
      </button>
      {open &&
        createPortal(
          <CityShareDialog region={region} stars={stars} starMap={starMap} places={places} shops={shops} jj={jj} onClose={close} />,
          buttonRef.current?.closest('.app') ?? document.body,
        )}
    </>
  )
}

function CityShareDialog({ region, stars, starMap, places, shops, jj, onClose }) {
  const touch = window.matchMedia('(hover: none)').matches
  const url = cityUrl(window.location.origin, region, jj ? 'jj' : 'travel')
  const [message, setMessage] = useState('')
  // 그림은 도시 정보가 바뀔 때만 다시 그린다
  const city = useMemo(() => ({ region, stars, places: places ?? [], shops: shops ?? [] }), [region, stars, places, shops])

  // 공유 창에 같이 실리는 한 줄 (카톡 등에서 링크 위에 보인다)
  const line = jj
    ? `${region.label} 짬뽕 · 최고 ${bowlText(stars)} | JONN의 짬뽕 기록`
    : `${region.label} · 별 ${starText(stars)} | JONN's Pick`

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('링크를 복사했어요')
    } catch {
      setMessage('복사가 막혀 있어요. 위 주소를 길게 눌러 복사해 주세요')
    }
  }

  async function send() {
    setMessage('')
    if (touch && navigator.share) {
      try {
        await navigator.share({ title: line, text: line, url })
        return
      } catch (e) {
        if (e.name === 'AbortError') return // 공유 창을 그냥 닫음
      }
    }
    copy()
  }

  return (
    <ShareShell title={`${region.label} 공유하기`} onClose={onClose}>
      <p className="share-hint">받은 사람이 링크를 열면 {region.label} 정보가 바로 펼쳐져요</p>
      <div className="city-link">
        <span className="city-link-url" title={readableUrl(url)}>
          {readableUrl(url).replace(/^https?:\/\//, '')}
        </span>
        <button type="button" className="city-link-btn" onClick={send}>
          {touch ? '링크 보내기' : '링크 복사'}
        </button>
      </div>
      <p className="city-link-message" role="status">
        {message}
      </p>
      <strong className="city-share-sub">그림으로 {touch ? '공유' : '저장'}</strong>
      <SharePanel starMap={starMap ?? null} mode={jj ? 'jj' : 'travel'} city={city} title="" className="share-panel-public" />
    </ShareShell>
  )
}
