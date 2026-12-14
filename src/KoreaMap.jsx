import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { buildGrid, drawBase, drawOverlay, makeLayout, regionAt } from './dotGrid.js'
import { makeRegions, rewind } from './regions.js'
import { starsOf, starText } from './visitStatus.js'
import Stars from './Stars.jsx'
import PlaceList from './PlaceList.jsx'

const TOOLTIP_MAX_PLACES = 5 // 툴팁에는 이만큼만 보여주고 나머지는 "외 N곳"

// 화면 전체를 덮는 도트 전광판 지도.
// - PC: 마우스를 올리면 그 지역에 흰 고리 + 커서 옆 툴팁 (이름, 별점, 인상적인 장소)
// - 클릭/탭: onPick(지역 정보) 를 불러 준다 (휴대폰 시트, PC 카드, 관리자 편집에 쓴다)
// - avoidBottom: 아래에서 올라온 시트가 고른 지역을 가리면 지도를 그만큼 위로 밀어 올린다
// - searchBar: 위쪽에 검색칸이 있는 화면(공개 화면)이면 휴대폰에서 지도를 조금 아래로
export default function KoreaMap({
  starMap,
  placesByRegion,
  onLoad,
  onPick,
  pickedId,
  avoidBottom = 0,
  ariaLabel,
  searchBar = false,
}) {
  const boardRef = useRef(null)
  const baseRef = useRef(null)
  const overlayRef = useRef(null)
  const [features, setFeatures] = useState(null)
  const [error, setError] = useState(null)
  const [size, setSize] = useState(null) // { w, h }
  const [hover, setHover] = useState(null) // { index, x, y }

  // 1) 처음 한 번 지도 파일을 불러온다.
  useEffect(() => {
    fetch('/korea-sigun.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((geo) => {
        const list = geo.features.map(rewind)
        setFeatures(list)
        onLoad?.(makeRegions(list))
      })
      .catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 2) 화면 크기를 지켜보다가 바뀌면 다시 그린다.
  useLayoutEffect(() => {
    const el = boardRef.current
    if (!el) return
    let timer
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(measure, 120) // 창 크기를 끄는 동안 너무 자주 다시 계산하지 않게
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      clearTimeout(timer)
    }
  }, [])

  const regions = useMemo(() => (features ? makeRegions(features) : null), [features])
  const grid = useMemo(
    () =>
      features && size?.w && size?.h
        ? buildGrid(features, size.w, size.h, makeLayout(size.w, size.h, { search: searchBar }))
        : null,
    [features, size, searchBar],
  )
  const indexOf = useMemo(() => new Map(regions?.map((r, i) => [r.id, i]) ?? []), [regions])
  const pickedIndex = pickedId ? (indexOf.get(pickedId) ?? -1) : -1

  // 3) 바탕 그림 (점 수만 개) — 격자나 방문 기록이 바뀔 때만
  useEffect(() => {
    if (grid) drawBase(baseRef.current, grid, features, starMap)
  }, [grid, features, starMap])

  // 4) 고리 덧그리기 — 마우스/선택이 바뀔 때마다 (가벼움)
  useEffect(() => {
    if (!grid) return
    drawOverlay(overlayRef.current, grid, [
      { index: hover && hover.index !== pickedIndex ? hover.index : -1, strong: false },
      { index: pickedIndex, strong: true },
    ])
  }, [grid, hover, pickedIndex])

  // 화면 좌표 → 격자 좌표 (지도가 위로 밀려 올라가 있어도 맞게)
  const local = (e) => {
    const box = overlayRef.current.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }

  function handleMove(e) {
    if (e.pointerType !== 'mouse' || !grid) return // 휴대폰 탭이 흉내 내는 "가짜 마우스"는 무시
    const [x, y] = local(e)
    const index = regionAt(grid, x, y, 2)
    setHover(index >= 0 ? { index, x: e.clientX, y: e.clientY } : null)
  }

  function handleClick(e) {
    if (!grid) return
    const [x, y] = local(e)
    const index = regionAt(grid, x, y, e.pointerType === 'mouse' ? 2 : 3)
    onPick?.(index >= 0 ? regions[index] : null)
  }

  // 시트가 고른 지역을 가리면 지도를 위로 밀어 올린다.
  let shift = 0
  if (grid && pickedIndex >= 0 && avoidBottom > 0) {
    const limit = grid.h - avoidBottom - 28
    const [, cy] = grid.centroids[pickedIndex]
    shift = Math.max(0, cy - limit)
  }

  // 이미 클릭해서 카드로 열어 둔 지역 위에서는 툴팁을 또 띄우지 않는다.
  const hovered = hover && hover.index !== pickedIndex && regions[hover.index]
  const hoveredPlaces = hovered ? (placesByRegion?.get(hovered.id) ?? []) : []
  const hoveredStars = hovered ? starsOf(starMap, hovered.id) : 0

  // 툴팁이 화면 밖으로 나가면 커서의 왼쪽/위쪽으로 뒤집는다.
  let tipStyle
  if (hovered) {
    const lines = Math.min(hoveredPlaces.length, TOOLTIP_MAX_PLACES + 1)
    const tipH = 44 + (lines ? 34 + lines * 21 : 0)
    const flipX = hover.x + 16 + 300 > (size?.w ?? 0)
    const flipY = hover.y + 16 + tipH > (size?.h ?? 0) - 8
    tipStyle = {
      left: hover.x,
      top: hover.y,
      transform: `translate(${flipX ? 'calc(-100% - 16px)' : '16px'}, ${flipY ? 'calc(-100% - 16px)' : '16px'})`,
    }
  }

  return (
    <div className="board" ref={boardRef}>
      {error && <p className="map-message">지도를 불러오지 못했어요 ({error})</p>}
      {!error && !grid && <p className="map-message">지도를 불러오는 중…</p>}
      <div className="board-layer" style={{ transform: `translateY(${-shift}px)` }}>
        <canvas ref={baseRef} className="board-canvas" aria-hidden="true" />
        <canvas
          ref={overlayRef}
          className="board-canvas board-touch"
          role="img"
          aria-label={ariaLabel}
          style={{ cursor: hover ? 'pointer' : 'default' }}
          onPointerMove={handleMove}
          onPointerLeave={() => setHover(null)}
          onClick={handleClick}
        />
        {grid && (
          <>
            <span className="inset-label" style={{ left: grid.inset.x + 6, top: grid.inset.y + 4 }}>
              울릉도
            </span>
            <span className="inset-label" style={{ left: grid.dokdo[0] - 9, top: grid.dokdo[1] + 6 }}>
              독도
            </span>
          </>
        )}
      </div>

      {hovered && (
        <div className="tooltip" style={tipStyle}>
          <div className="tooltip-head">
            <b>{hovered.label}</b>
            {hovered.sidoShort && <span className="tooltip-sub"> · {hovered.sidoShort}</span>}
            {hoveredStars ? (
              <span className="tooltip-stars">
                <Stars value={hoveredStars} size={11} />
                {starText(hoveredStars)}
              </span>
            ) : (
              <span className="tooltip-sub"> · 안 가봄</span>
            )}
          </div>
          {hoveredPlaces.length > 0 && (
            <>
              <PlaceList places={hoveredPlaces} max={TOOLTIP_MAX_PLACES} />
              {hoveredPlaces.some((p) => p.naver_url) && (
                <p className="tooltip-hint">클릭하면 네이버 지도 링크</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
