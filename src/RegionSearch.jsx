import { useMemo, useRef, useState } from 'react'
import Stars from './Stars.jsx'
import { starsOf } from './visitStatus.js'

const MAX_RESULTS = 8

// 지역 이름으로 찾기 (공개 화면). 글자를 치면 이름에 그 글자가 들어간 지역이 아래에 뜨고,
// 하나를 고르면 지도에서 지역을 누른 것과 똑같이 정보 카드(휴대폰은 아래 시트)가 열린다.
// 예: "포" → 포항시, 포천시 / "고성" → 강원 고성군, 경남 고성군
export default function RegionSearch({ regions, starMap, onPick }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)

  const q = query.replace(/\s/g, '')
  const results = useMemo(() => {
    if (!q || !regions) return []
    const hits = regions.filter((r) => r.label.replace(/\s/g, '').includes(q))
    // 이름이 그 글자로 시작하는 지역을 먼저 (예: "주" → 주로 '주'로 시작하는 곳이 위로)
    const starts = (r) => (r.name.startsWith(q) || r.label.startsWith(q) ? 0 : 1)
    hits.sort((a, b) => starts(a) - starts(b) || a.label.localeCompare(b.label, 'ko'))
    return hits.slice(0, MAX_RESULTS)
  }, [q, regions])

  function choose(region) {
    onPick(region)
    setQuery('')
    setOpen(false)
    inputRef.current?.blur() // 휴대폰 자판을 내린다
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      choose(results[active])
    } else if (e.key === 'Escape') {
      setQuery('')
      setOpen(false)
    }
  }

  const showList = open && q.length > 0

  return (
    <div className="search">
      <input
        ref={inputRef}
        className="search-input"
        type="search"
        value={query}
        placeholder="지역 찾기 (예: 강릉)"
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
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul className="search-results" id="search-results" role="listbox">
          {results.length === 0 && <li className="search-empty">찾는 지역이 없어요</li>}
          {results.map((r, i) => {
            const stars = starsOf(starMap, r.id)
            return (
              <li
                key={r.id}
                role="option"
                aria-selected={i === active}
                className={i === active ? 'is-active' : ''}
                // 누르는 순간 입력칸이 포커스를 잃어 목록이 먼저 닫히지 않게 막고, 클릭에서 고른다
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(r)}
                onPointerEnter={() => setActive(i)}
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
      )}
    </div>
  )
}
