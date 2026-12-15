import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as d3 from 'd3'
import { buildGrid, drawBase, drawOverlay, makeLayout, regionAt } from './dotGrid.js'
import { makeRegions, rewind } from './regions.js'
import { starsOf, starText } from './visitStatus.js'
import Stars from './Stars.jsx'
import PlaceList from './PlaceList.jsx'

const TOOLTIP_MAX_PLACES = 5 // 툴팁에는 이만큼만 보여주고 나머지는 "외 N곳"
const MAX_ZOOM = 8 // 가장 크게 확대했을 때 배율 (전국 화면의 8배)
const TAP_MOVE = 8 // 손가락·마우스가 이만큼(px) 넘게 움직이면 "누르기"가 아니라 "끌기"로 본다
const same = (a, b) => a.k === b.k && a.x === b.x && a.y === b.y

// 화면 전체를 덮는 도트 전광판 지도.
// - PC: 마우스를 올리면 그 지역에 흰 고리 + 커서 옆 툴팁 (이름, 별점, 인상적인 장소)
// - 클릭/탭: onPick(지역 정보) 를 불러 준다 (휴대폰 시트, PC 카드, 관리자 편집에 쓴다)
// - avoidBottom: 아래에서 올라온 시트가 고른 지역을 가리면 지도를 그만큼 위로 밀어 올린다
// - searchBar: 위쪽에 검색칸이 있는 화면(공개 화면)이면 휴대폰에서 지도를 조금 아래로
// - 확대·축소: 휴대폰은 두 손가락 벌리기·두 번 탭, PC는 마우스 휠·더블클릭·+/− 버튼, 끌면 이동
//   (d3-zoom이 손가락·마우스 움직임을 배율과 이동 거리로 바꿔 준다)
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

  // 확대·이동 상태는 두 가지를 따로 들고 있다.
  // - live: 손가락을 움직이는 지금 이 순간의 상태 (1초에 60번 바뀐다)
  // - view: 점을 실제로 다시 찍어 둔 상태. 손을 뗀 뒤에만 바뀐다 (점 수만 개를 다시 계산하니까).
  // 손을 떼기 전까지는 이미 그려 둔 그림을 사진처럼 늘리고 옮겨서 보여 주고(미리보기),
  // 손을 떼면 그 배율에 맞게 점을 새로 찍는다. 지도 앱이 확대 후 선명한 타일을 다시 받아 오는 것과 같다.
  const [view, setView] = useState(d3.zoomIdentity)
  const liveRef = useRef(d3.zoomIdentity)
  const drawnRef = useRef(d3.zoomIdentity) // 지금 캔버스에 그려져 있는 상태
  const layerRef = useRef(null) // 손가락·휠을 받는 층 (d3-zoom을 붙인다)
  const zoomBoxRef = useRef(null) // 미리보기로 늘리고 옮기는 층
  const zoomRef = useRef(null)
  const pointersRef = useRef(new Set()) // 화면에 닿아 있는 손가락(또는 마우스) 수
  const tapRef = useRef(null) // 누르기 시작한 곳 { id, x, y }
  const [zoomK, setZoomK] = useState(1) // 버튼을 켜고 끄는 데 쓰는 현재 배율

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
        ? buildGrid(features, size.w, size.h, makeLayout(size.w, size.h, { search: searchBar }), view)
        : null,
    [features, size, searchBar, view],
  )
  const indexOf = useMemo(() => new Map(regions?.map((r, i) => [r.id, i]) ?? []), [regions])
  const pickedIndex = pickedId ? (indexOf.get(pickedId) ?? -1) : -1

  // 미리보기: 그려 둔 그림(drawn)을 지금 상태(live)에 맞게 늘리고 옮긴다.
  function preview() {
    const el = zoomBoxRef.current
    if (!el) return
    const r = drawnRef.current
    const t = liveRef.current
    const s = t.k / r.k
    el.style.transform = same(r, t) ? '' : `translate(${t.x - r.x * s}px, ${t.y - r.y * s}px) scale(${s})`
  }

  // 3) 확대·축소 장치 달기. 화면 크기가 바뀌면 전국 화면으로 돌아간다 (지도 자리가 새로 정해지니까).
  useEffect(() => {
    if (!size?.w || !size?.h) return
    const extent = [
      [0, 0],
      [size.w, size.h],
    ]
    const zoom = d3
      .zoom()
      .scaleExtent([1, MAX_ZOOM])
      .extent(extent)
      .translateExtent(extent) // 지도 밖으로 멀리 끌고 나가지 못하게
      .on('zoom', (e) => {
        liveRef.current = e.transform
        setHover((h) => (h && e.sourceEvent ? null : h)) // 움직이는 동안 툴팁은 숨긴다
        preview()
      })
      .on('end', (e) => {
        setZoomK(e.transform.k)
        setView((v) => (same(v, e.transform) ? v : e.transform))
      })
    zoomRef.current = zoom
    const sel = d3.select(layerRef.current).call(zoom)
    sel.call(zoom.transform, d3.zoomIdentity)
    return () => {
      sel.interrupt().on('.zoom', null)
    }
  }, [size])

  // 4) 바탕 그림 (점 수만 개) — 격자(화면 크기·확대 정도)나 방문 기록이 바뀔 때만.
  //    새 그림을 그리는 순간 미리보기 늘림을 풀어야 깜빡이지 않아서, 화면에 보이기 전(LayoutEffect)에 한다.
  useLayoutEffect(() => {
    if (!grid) return
    drawBase(baseRef.current, grid, features, starMap)
    drawnRef.current = grid.view
    preview()
  }, [grid, features, starMap])

  // 5) 고리 덧그리기 — 마우스/선택이 바뀔 때마다 (가벼움)
  useLayoutEffect(() => {
    if (!grid) return
    drawOverlay(overlayRef.current, grid, [
      { index: hover && hover.index !== pickedIndex ? hover.index : -1, strong: false },
      { index: pickedIndex, strong: true },
    ])
  }, [grid, hover, pickedIndex])

  // 6) 다른 곳(검색 등)에서 고른 지역이 확대된 화면 밖에 있으면 그쪽으로 지도를 옮긴다.
  useEffect(() => {
    if (!grid || pickedIndex < 0 || grid.view.k === 1) return
    const [cx, cy] = grid.centroids[pickedIndex]
    const bottom = grid.h - avoidBottom
    const m = 40
    if (cx > m && cx < grid.w - m && cy > m && cy < bottom - m) return
    const k = grid.view.k
    d3.select(layerRef.current)
      .transition()
      .duration(400)
      .call(zoomRef.current.translateBy, (grid.w / 2 - cx) / k, (bottom / 2 - cy) / k)
    // 고른 지역이 바뀔 때만 (확대할 때마다 끌려가면 안 되니까)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedIndex])

  // +/− 버튼과 "전체" 버튼
  function zoomBy(factor) {
    d3.select(layerRef.current).transition().duration(250).call(zoomRef.current.scaleBy, factor)
  }
  function zoomReset() {
    d3.select(layerRef.current).transition().duration(300).call(zoomRef.current.transform, d3.zoomIdentity)
  }

  // 화면 좌표 → 격자 좌표 (지도가 위로 밀려 올라가 있거나, 확대 미리보기 중이어도 맞게)
  const local = (e) => {
    const box = overlayRef.current.getBoundingClientRect()
    const s = liveRef.current.k / drawnRef.current.k
    return [(e.clientX - box.left) / s, (e.clientY - box.top) / s]
  }

  function handleMove(e) {
    if (e.pointerType !== 'mouse' || !grid) return // 휴대폰 탭이 흉내 내는 "가짜 마우스"는 무시
    if (e.buttons) return setHover(null) // 끌어서 옮기는 중
    const [x, y] = local(e)
    const index = regionAt(grid, x, y, 2)
    setHover(index >= 0 ? { index, x: e.clientX, y: e.clientY } : null)
  }

  // "누르기"(탭·클릭)인지 "끌기·벌리기"인지 직접 가린다:
  // 손가락 하나로 눌렀다가 거의 안 움직이고 뗐을 때만 지역을 고른다.
  function handleDown(e) {
    pointersRef.current.add(e.pointerId)
    const single = pointersRef.current.size === 1 && e.button === 0
    tapRef.current = single ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
  }

  function handleUp(e) {
    pointersRef.current.delete(e.pointerId)
    const tap = tapRef.current
    tapRef.current = null
    if (!tap || tap.id !== e.pointerId || !grid) return
    if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_MOVE) return
    const [x, y] = local(e)
    const index = regionAt(grid, x, y, e.pointerType === 'mouse' ? 2 : 3)
    onPick?.(index >= 0 ? regions[index] : null)
  }

  function handleCancel(e) {
    pointersRef.current.delete(e.pointerId)
    tapRef.current = null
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
      <div ref={layerRef} className="board-layer" style={{ transform: `translateY(${-shift}px)` }}>
        <div ref={zoomBoxRef} className="board-zoom">
          <canvas ref={baseRef} className="board-canvas" aria-hidden="true" />
          <canvas
            ref={overlayRef}
            className="board-canvas board-touch"
            role="img"
            aria-label={ariaLabel}
            style={{ cursor: hover ? 'pointer' : zoomK > 1 ? 'grab' : 'default' }}
            onPointerMove={handleMove}
            onPointerLeave={() => setHover(null)}
            onPointerDown={handleDown}
            onPointerUp={handleUp}
            onPointerCancel={handleCancel}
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
      </div>

      {grid && (
        <div className={zoomK > 1 ? 'zoom-ctrl is-zoomed' : 'zoom-ctrl'} aria-label="지도 확대·축소">
          <button type="button" className="zoom-in" onClick={() => zoomBy(2)} disabled={zoomK >= MAX_ZOOM} aria-label="확대">
            +
          </button>
          <button type="button" className="zoom-out" onClick={() => zoomBy(0.5)} disabled={zoomK <= 1} aria-label="축소">
            −
          </button>
          <button type="button" className="zoom-reset" onClick={zoomReset} disabled={zoomK <= 1} aria-label="전국 보기">
            전국
          </button>
        </div>
      )}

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
