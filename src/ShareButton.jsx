import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SharePanel from './SharePanel.jsx'
import useSwipeDown from './useSwipeDown.js'

// 공개 화면의 "공유하기" 버튼.
//  - PC·태블릿: 정보 카드의 "여정 N%" 줄 오른쪽 (place = 'card')
//  - 휴대폰: 검색칸 줄의 주사위 오른쪽 네모 아이콘 (place = 'row'). 위쪽 숫자 줄은 좁아서 넣으면 글자가 줄바꿈된다.
//  두 자리에 하나씩 놓고 CSS가 화면 폭에 맞는 쪽만 보여준다.
// 누르면 작은 창이 열리고, 관리자 화면과 같은 공유 이미지(피드 4:5 · 스토리 9:16)를 미리 만들어 보여준다.
// 그림을 누르면 휴대폰은 공유 창(인스타·카톡 등), PC는 PNG 저장 (src/SharePanel.jsx).
// 짬뽕 모드에서 누르면 짬뽕 지도 그림이 나온다.

// 도트 공유 아이콘: 위로 솟는 화살표 + 아래 쟁반 ('#' 자리에 동그란 점)
const ICON = [
  '....#....',
  '...###...',
  '..#.#.#..',
  '....#....',
  '##..#..##',
  '#.......#',
  '#.......#',
  '#.......#',
  '#########',
]

export function ShareIcon() {
  const dots = ICON.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? [x, y] : null)).filter(Boolean))
  return (
    <svg className="share-icon" viewBox="0 0 9 9" aria-hidden="true">
      {dots.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.42} />
      ))}
    </svg>
  )
}

export default function ShareButton({ starMap, mode = 'travel', shops = 0, shopList, place = 'card' }) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef(null)
  const jj = mode === 'jj'
  function close() {
    setOpen(false)
    buttonRef.current?.focus() // 키보드로 쓰는 사람이 제자리로 돌아오게
  }
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`share-open share-open-${place}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label="지도 이미지로 공유하기"
        title="지도 이미지로 공유하기"
      >
        <ShareIcon />
        <span className="share-open-word">공유하기</span>
      </button>
      {/* 창은 정보 카드 밖(.app 바로 아래)에 붙인다. 카드 안에 두면 범례 카드·JONN이 창 위로 올라와 버린다 */}
      {open &&
        createPortal(
          <ShareDialog starMap={starMap} mode={mode} shops={shops} shopList={shopList} jj={jj} onClose={close} />,
          buttonRef.current?.closest('.app') ?? document.body,
        )}
    </>
  )
}

function ShareDialog({ starMap, mode, shops, shopList, jj, onClose }) {
  const touch = window.matchMedia('(hover: none)').matches
  return (
    <ShareShell title={jj ? '짬뽕 지도 공유하기' : '여행 지도 공유하기'} onClose={onClose}>
      <p className="share-hint">
        {touch ? '그림을 누르면 인스타·카톡 등으로 바로 공유돼요' : '그림을 누르면 PNG 이미지로 저장돼요'}
      </p>
      <SharePanel starMap={starMap} mode={mode} shops={shops} shopList={shopList} title="" className="share-panel-public" />
    </ShareShell>
  )
}

// 공유 창 틀: 어두운 바탕 + 가운데 창(휴대폰은 아래에서 올라오는 시트) + 제목 + ✕.
// 지도 공유(위)와 도시 공유(CityShare.jsx), 짬뽕 제보·여행 추천 창(TipDialog.jsx)이 같이 쓴다. Esc·바탕 누르기로 닫힌다.
// 휴대폰(폭 700px 미만)은 지역 시트처럼 아래로 쓸어내려도 닫힌다 (2026-12-17 JONN 요청, src/useSwipeDown.js).
export function ShareShell({ title, onClose, children, icon = <ShareIcon />, className = '' }) {
  const closeRef = useRef(null)
  const dialogRef = useRef(null)
  const [phone] = useState(() => window.matchMedia('(max-width: 699px)').matches)
  useSwipeDown(phone ? dialogRef : null, onClose)

  // Esc로 닫기, 열리면 닫기 버튼에 초점 (키보드로도 바로 고를 수 있게)
  useEffect(() => closeRef.current?.focus(), [])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="share-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section
        ref={dialogRef}
        className={`share-dialog ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
      >
        {/* 손잡이 막대: 휴대폰에서만 보인다 (쓸어내려 닫을 수 있다는 표시) */}
        <div className="sheet-handle share-handle" aria-hidden="true" />
        <div className="share-head">
          <h2 id="share-title" className="share-title">
            {icon}
            {title}
          </h2>
          <button ref={closeRef} type="button" className="sheet-close" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
