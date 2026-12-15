import { useEffect, useMemo, useRef, useState } from 'react'
import Stars from './Stars.jsx'
import { starsOf } from './visitStatus.js'

const MAX_RESULTS = 30 // 글자를 쳤을 때 보여주는 최대 개수 (목록은 스크롤된다)
const LIST_MAX = 360 // 목록 상자의 최대 높이(px). 화면(휴대폰 자판 위)이 이보다 좁으면 그만큼만
const LIST_MIN = 120
const SCREEN_GAP = 16 // 목록 상자 아래와 화면(자판) 끝 사이 여백
const HINT = '지역 찾기 (예: 강릉)'

// 도트 돋보기: 7×7칸 그림 (X = 점 하나). 지도와 같은 동그란 점으로 그린다.
const MAGNIFIER = [
  '.XXX...',
  'X...X..',
  'X...X..',
  'X...X..',
  '.XXX...',
  '.....X.',
  '......X',
]
const MAGNIFIER_DOTS = MAGNIFIER.flatMap((row, y) =>
  [...row].map((c, x) => (c === 'X' ? [x, y] : null)).filter(Boolean),
)

function DotMagnifier() {
  return (
    <svg className="search-icon" viewBox="0 0 7 7" aria-hidden="true">
      {MAGNIFIER_DOTS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.45} />
      ))}
    </svg>
  )
}

// 검색칸이 비어 있을 때 보여줄 "가본 곳" 목록: 별점 높은 순, 같은 별점이면 가나다순.
// (가나다순으로만 바꾸고 싶으면 아래 sort에서 별점 비교 부분을 빼면 된다)
function visitedList(regions, starMap) {
  return regions
    .map((r) => ({ r, stars: starsOf(starMap, r.id) }))
    .filter((x) => x.stars > 0)
    .sort((a, b) => b.stars - a.stars || a.r.label.localeCompare(b.r.label, 'ko'))
    .map((x) => x.r)
}

// 목록 상자가 화면 밖(휴대폰은 자판 밑)으로 넘치지 않게, 검색칸 아래 남은 높이를 잰다.
// visualViewport = 자판을 뺀 "지금 눈에 보이는 화면" 크기
function useRoomBelow(anchorRef, active) {
  const [room, setRoom] = useState(LIST_MAX)
  useEffect(() => {
    if (!active) return
    const vv = window.visualViewport
    const measure = () => {
      const el = anchorRef.current
      if (!el) return
      const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight
      const free = bottom - el.getBoundingClientRect().bottom - 6 - SCREEN_GAP
      setRoom(Math.max(LIST_MIN, Math.min(LIST_MAX, Math.floor(free))))
    }
    measure()
    vv?.addEventListener('resize', measure)
    vv?.addEventListener('scroll', measure)
    window.addEventListener('resize', measure)
    return () => {
      vv?.removeEventListener('resize', measure)
      vv?.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [anchorRef, active])
  return room
}

// 지역 이름으로 찾기 (공개 화면).
// - 검색칸을 누르기만 하면(아직 아무것도 안 쳤을 때) 가본 지역이 별점 높은 순으로 쭉 나온다.
// - 글자를 치면 이름에 그 글자가 들어간 지역(안 가본 곳도 포함)으로 좁혀진다.
// - 하나를 고르면 지도에서 지역을 누른 것과 똑같이 정보 카드(휴대폰은 아래 시트)가 열린다.
// 예: "포" → 포항시, 포천시 / "고성" → 강원 고성군, 경남 고성군
export default function RegionSearch({ regions, starMap, onPick }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1) // 키보드로 고른 줄 (-1 = 아직 없음)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  const q = query.replace(/\s/g, '')
  const visited = useMemo(() => (regions ? visitedList(regions, starMap) : []), [regions, starMap])
  const results = useMemo(() => {
    if (!regions) return []
    if (!q) return visited
    const hits = regions.filter((r) => r.label.replace(/\s/g, '').includes(q))
    // 이름이 그 글자로 시작하는 지역을 먼저 (예: "주" → 주로 '주'로 시작하는 곳이 위로)
    const starts = (r) => (r.name.startsWith(q) || r.label.startsWith(q) ? 0 : 1)
    hits.sort((a, b) => starts(a) - starts(b) || a.label.localeCompare(b.label, 'ko'))
    return hits.slice(0, MAX_RESULTS)
  }, [q, regions, visited])

  const showList = open
  const room = useRoomBelow(inputRef, showList)

  // 키보드 ↑↓로 움직일 때, 고른 줄이 목록 밖으로 나가면 따라서 스크롤
  useEffect(() => {
    if (!showList) return
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, showList])

  // 목록이 새로 열리거나 내용이 바뀌면 맨 위부터
  useEffect(() => {
    if (showList && listRef.current) listRef.current.scrollTop = 0
  }, [showList, q])

  function choose(region) {
    onPick(region)
    setQuery('')
    setOpen(false)
    inputRef.current?.blur() // 휴대폰 자판을 내린다
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) {
        setActive(-1)
        return setOpen(true)
      }
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault()
      choose(results[active])
    } else if (e.key === 'Escape') {
      setQuery('')
      setOpen(false)
    }
  }

  return (
    <div className="search">
      <DotMagnifier />
      {/* 안내 문구: 입력칸이 비어 있을 때만. 앞에 라임색 커서가 깜빡인다 (누르면 진짜 커서로 바뀐다) */}
      {query === '' && (
        <span className="search-hint" aria-hidden="true">
          <i className="search-cursor" />
          {HINT}
        </span>
      )}
      <input
        ref={inputRef}
        className="search-input"
        type="search"
        value={query}
        aria-label="지역 이름으로 찾기"
        role="combobox"
        aria-expanded={showList}
        aria-controls="search-results"
        aria-autocomplete="list"
        enterKeyHint="search"
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => {
          // 비어 있는 채로 열면 아무 줄도 고르지 않은 상태로 (↓를 누르면 첫 줄부터)
          setActive(query ? 0 : -1)
          setOpen(true)
        }}
        // 이미 포커스가 있는데(Esc로 닫은 뒤) 다시 누르면 또 연다
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        // 누르는 순간 입력칸이 포커스를 잃어 목록이 먼저 닫히지 않게 막는다 (스크롤 막대를 잡을 때도)
        <div className="search-results" style={{ maxHeight: room }} onMouseDown={(e) => e.preventDefault()}>
          {!q && (
            <div className="search-head">
              {visited.length > 0 ? (
                <>
                  가본 곳 <b>{visited.length}</b>
                  <span>별점 높은 순</span>
                </>
              ) : (
                '아직 가본 곳이 없어요'
              )}
            </div>
          )}
          <ul className="search-list" id="search-results" role="listbox" ref={listRef}>
            {q && results.length === 0 && <li className="search-empty">찾는 지역이 없어요</li>}
            {results.map((r, i) => {
              const stars = starsOf(starMap, r.id)
              return (
                <li
                  key={r.id}
                  role="option"
                  aria-selected={i === active}
                  className={i === active ? 'is-active' : ''}
                  onClick={() => choose(r)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                >
                  <span className="search-name">
                    {r.label}
                    {/* 이름이 겹치는 곳(강원 고성군)은 이름에 이미 시도가 붙어 있어서 또 쓰지 않는다 */}
                    {r.sidoShort && !r.label.startsWith(r.sidoShort) && (
                      <span className="search-sido">{r.sidoShort}</span>
                    )}
                  </span>
                  {stars ? <Stars value={stars} size={10} /> : <span className="search-none">안 가봄</span>}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
