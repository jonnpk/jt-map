import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { buildMiniGrid, drawBase, drawBorders, drawOverlay, regionAt } from './dotGrid.js'
import { rewind } from './regions.js'
import { starsOf } from './visitStatus.js'
import { GU_REGIONS, SEOUL_ID, loadSeoulGu } from './seoulGu.js'

// 서울 카드 (휴대폰 짬뽕 모드, 2026-12-16 JONN 요청)
// 휴대폰 전국 지도에서 서울을 누르면 아래 시트 안에 서울을 크게 확대한 작은 도트 지도가 나온다.
// 비유: 전국 지도 위에 서울만 비추는 돋보기를 시트 안에 하나 꽂아 둔 것.
// 하는 일은 큰 지도와 같다.
//  - 구마다 그 구 짬뽕집 중 가장 많은 그릇 수로 칠한다 (그릇 3개는 빛번짐)
//  - 구를 누르면 그 구를 고른다 (흰 고리, 시트 내용이 그 구 짬뽕집으로)
//  - 범례에서 그릇 수를 골라 거르는 중이면 그 그릇 수인 구만 빛나고 그 구만 누를 수 있다
//  - 빈 곳(바다)을 누르면 서울 전체로 돌아간다
// PC·태블릿은 지금처럼 지도 옆 서울 상자를 쓴다 (src/dotGrid.js 의 seoulBox).

const MAX_H = 240 // 카드 지도 높이 최대 (px). 서울 모양은 가로:세로 ≈ 1.25:1
const LABEL_H = 22 // 위쪽 이름표 자리
const TAP_MOVE = 8 // 손가락이 이만큼(px) 넘게 움직였으면 누르기가 아니라 시트 쓸어내리기

export default function SeoulMap({ starMap, pickedId, focusStars = 0, onPick, seoulRegion }) {
  const wrapRef = useRef(null)
  const baseRef = useRef(null)
  const linesRef = useRef(null)
  const overlayRef = useRef(null)
  const tapRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [features, setFeatures] = useState(null)
  const [hover, setHover] = useState(-1)

  useEffect(() => {
    let alive = true
    loadSeoulGu()
      .then((geo) => alive && setFeatures(geo.features.map(rewind)))
      .catch((e) => console.warn('서울 구 지도를 불러오지 못했어요:', e.message))
    return () => {
      alive = false
    }
  }, [])

  // 시트 폭에 맞춘다
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const height = Math.min(MAX_H, Math.round(width / 1.25 + LABEL_H))
  const grid = useMemo(() => {
    if (!features || width < 120) return null
    const rect = { x: 10, y: LABEL_H + 4, w: width - 20, h: height - LABEL_H - 12 }
    const mapW = Math.min(rect.w, rect.h * 1.25)
    const cell = Math.max(5, Math.min(8, Math.round(mapW / 40))) // 서울이 점 40개쯤 폭으로
    return buildMiniGrid(features, width, height, rect, cell)
  }, [features, width, height])

  const regions = useMemo(() => {
    const byId = new Map(GU_REGIONS.map((r) => [r.id, r]))
    return features?.map((f) => byId.get(f.properties.id)) ?? []
  }, [features])
  const pickedIndex = regions.findIndex((r) => r?.id === pickedId)
  const canPick = focusStars ? (i) => starsOf(starMap, regions[i]?.id) === focusStars : null

  useLayoutEffect(() => {
    if (!grid) return
    drawBase(baseRef.current, grid, features, starMap, { focus: focusStars })
    drawBorders(linesRef.current, grid)
  }, [grid, features, starMap, focusStars])

  useLayoutEffect(() => {
    if (!grid) return
    drawOverlay(overlayRef.current, grid, [
      { index: hover !== pickedIndex ? hover : -1, strong: false },
      { index: pickedIndex, strong: true },
    ])
  }, [grid, hover, pickedIndex])

  const local = (e) => {
    const box = overlayRef.current.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }

  function handleMove(e) {
    if (e.pointerType !== 'mouse' || !grid) return
    setHover(regionAt(grid, ...local(e), 1, canPick))
  }

  function handleDown(e) {
    tapRef.current = e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
  }

  function handleUp(e) {
    const tap = tapRef.current
    tapRef.current = null
    if (!tap || tap.id !== e.pointerId || !grid) return
    if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_MOVE) return
    const [x, y] = local(e)
    const index = regionAt(grid, x, y, e.pointerType === 'mouse' ? 1 : 2, canPick)
    if (index >= 0) return onPick(regions[index])
    if (canPick && regionAt(grid, x, y, 0) >= 0) return // 거르는 중에 꺼진 구를 누름: 아무 일 없음
    if (pickedId !== SEOUL_ID) onPick(seoulRegion) // 빈 곳: 서울 전체로
  }

  const guPicked = pickedId !== SEOUL_ID
  return (
    <div className="seoul-card" ref={wrapRef} style={{ height }}>
      <span className="seoul-card-label">
        서울 <small>구를 눌러 보기</small>
      </span>
      {guPicked && seoulRegion && (
        <button type="button" className="seoul-card-all" onClick={() => onPick(seoulRegion)}>
          서울 전체
        </button>
      )}
      <canvas ref={baseRef} className="seoul-card-canvas" aria-hidden="true" />
      <canvas ref={linesRef} className="seoul-card-canvas" aria-hidden="true" />
      <canvas
        ref={overlayRef}
        className="seoul-card-canvas seoul-card-touch"
        role="img"
        aria-label="서울 25개 구 짬뽕 지도. 구를 누르면 그 구 짬뽕집을 보여줘요"
        style={{ cursor: hover >= 0 ? 'pointer' : 'default' }}
        onPointerMove={handleMove}
        onPointerLeave={() => setHover(-1)}
        onPointerDown={handleDown}
        onPointerUp={handleUp}
        onPointerCancel={() => (tapRef.current = null)}
      />
    </div>
  )
}
