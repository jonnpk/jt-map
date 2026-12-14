import * as d3 from 'd3'
import { BOARD, NONE_COLOR, STAR_VALUES, colorOf, glows, starsOf } from './visitStatus.js'

// ─────────────────────────────────────────────────────────────
// 도트 지도의 원리: 화면 위에 모눈종이(격자)를 깔고,
// 칸마다 "이 칸의 한가운데가 어느 시·군 안에 있지?"를 물어서
// 그 시·군의 색으로 점을 하나 찍는다. 바다 칸에는 아주 흐린 점을 찍는다.
// ─────────────────────────────────────────────────────────────

const ULLEUNG_ID = '47940' // 울릉군: 본토와 멀어서 오른쪽 위 작은 상자(인셋)에 따로 그린다
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

// 화면 크기에 따라 지도가 들어갈 자리와 점 간격을 정한다.
// search: 휴대폰 위쪽에 검색칸 줄이 있으면(공개 화면) 그만큼 지도를 아래로 내린다.
export function makeLayout(w, h, { search = false } = {}) {
  const mobile = w < 700
  if (mobile) {
    const top = search ? 136 : 84 // 위쪽 숫자 줄 (+ 검색칸)
    const bottom = 64 // 아래쪽 범례 줄
    const rect = { x: 10, y: top, w: w - 70, h: h - top - bottom }
    return { mobile, rect, cell: clamp(Math.round(rect.h / 104), 4, 6), insetSize: [80, 52] }
  }
  // PC: 지도는 화면 높이를 꽉 채우고, 왼쪽에 떠 있는 카드 자리를 조금 비워 둔다.
  const rect = { x: w * 0.27, y: 30, w: w * 0.5, h: h - 60 }
  return { mobile, rect, cell: clamp(Math.round(rect.h / 105), 6, 9), insetSize: [150, 92] }
}

// 격자 만들기: 칸마다 주인(지역 번호)을 정해 둔다. 화면 크기가 바뀔 때만 다시 계산한다.
// layout을 주면 그 자리·점 간격을 쓴다 (공유 이미지처럼 화면이 아닌 그림을 만들 때).
export function buildGrid(features, w, h, layout = makeLayout(w, h)) {
  const L = layout
  const { rect, cell } = L
  const ul = features.findIndex((f) => f.properties.id === ULLEUNG_ID)
  const main = { type: 'FeatureCollection', features: features.filter((_, i) => i !== ul) }

  // 위도·경도 → 화면 좌표로 바꾸는 "펜"
  const projection = d3
    .geoMercator()
    .fitExtent([[rect.x, rect.y], [rect.x + rect.w, rect.y + rect.h]], main)
  const path = d3.geoPath(projection)

  // 울릉도·독도 상자: 본토 오른쪽 위
  const [[, top], [right]] = path.bounds(main)
  const [iw, ih] = L.insetSize
  const inset = L.mobile
    ? { x: w - iw - 10, y: rect.y + 8, w: iw, h: ih }
    : { x: Math.min(right + 24, w - iw - 24), y: top + 60, w: iw, h: ih }
  const insetPath =
    ul >= 0
      ? d3.geoPath(
          d3.geoMercator().fitExtent(
            [[inset.x + 8, inset.y + 18], [inset.x + inset.w * 0.55, inset.y + inset.h - 8]],
            features[ul],
          ),
        )
      : null
  // 지도 데이터에 독도 모양이 없어서, 상자 안 오른쪽에 점 하나로 직접 표시한다 (울릉군 소속).
  const dokdo = [inset.x + inset.w * 0.8, inset.y + inset.h * 0.62]
  const pathOf = (i) => (i === ul ? insetPath : path)

  const cols = Math.floor(w / cell)
  const rows = Math.floor(h / cell)
  const ctx = document.createElement('canvas').getContext('2d')
  const shapes = features.map((f, i) => new Path2D(pathOf(i)(f) || ''))
  const boxes = features.map((f, i) => pathOf(i).bounds(f))

  // 칸마다 주인 정하기 (-1 = 바다)
  const owner = new Int16Array(cols * rows).fill(-1)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * cell
      const y = (r + 0.5) * cell
      for (let i = 0; i < features.length; i++) {
        const [[x0, y0], [x1, y1]] = boxes[i]
        if (x < x0 || x > x1 || y < y0 || y > y1) continue
        if (ctx.isPointInPath(shapes[i], x, y)) {
          owner[r * cols + c] = i
          break
        }
      }
    }
  }

  // 너무 작아서 점이 하나도 안 잡힌 지역(작은 섬 등)은 가운데 칸 하나를 준다.
  const centroids = features.map((f, i) => pathOf(i).centroid(f))
  const cellAt = (x, y) => {
    const c = Math.floor(x / cell)
    const r = Math.floor(y / cell)
    return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : -1
  }
  const has = new Array(features.length).fill(false)
  owner.forEach((i) => i >= 0 && (has[i] = true))
  features.forEach((_, i) => {
    const k = cellAt(...centroids[i])
    if (!has[i] && k >= 0) owner[k] = i
  })
  if (ul >= 0) {
    const k = cellAt(...dokdo)
    if (k >= 0) owner[k] = ul
  }

  // 지역별로 자기 칸 목록 (강조 고리를 그릴 때 쓴다)
  const cellsOf = features.map(() => [])
  owner.forEach((i, k) => i >= 0 && cellsOf[i].push(k))

  return { ...L, w, h, cols, rows, owner, cellsOf, centroids, inset, dokdo }
}

// (x, y) 위치의 지역 번호. 바다 위라면 radius 칸 안에서 가장 가까운 지역을 "자석처럼" 잡는다.
// 광명·과천처럼 점이 1~3개뿐인 작은 도시도 고르기 쉽게 하려는 것.
export function regionAt(grid, x, y, radius = 2) {
  const { cell, cols, rows, owner } = grid
  const c0 = Math.floor(x / cell)
  const r0 = Math.floor(y / cell)
  if (c0 < 0 || r0 < 0 || c0 >= cols || r0 >= rows) return -1
  if (owner[r0 * cols + c0] >= 0) return owner[r0 * cols + c0]
  let best = -1
  let bestD = Infinity
  for (let r = r0 - radius; r <= r0 + radius; r++) {
    for (let c = c0 - radius; c <= c0 + radius; c++) {
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue
      const i = owner[r * cols + c]
      const d = (c - c0) ** 2 + (r - r0) ** 2
      if (i >= 0 && d < bestD) {
        best = i
        bestD = d
      }
    }
  }
  return best
}

// 캔버스를 화면 크기 × 화면 선명도(dpr)에 맞춘다.
function fit(canvas, w, h) {
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { ctx, dpr }
}

// 바탕 그림: 바다 점 + 지역 점. 방문 기록이 바뀔 때만 다시 그린다.
export function drawBase(canvas, grid, features, starMap) {
  const { ctx, dpr } = fit(canvas, grid.w, grid.h)
  paintDots(ctx, grid, features, starMap, 6 * dpr)
}

// 점 찍기 (화면 지도와 공유 이미지가 함께 쓴다).
// glowBlur: 5점 점의 빛번짐 크기. starsFor를 주면 방문 기록 대신 그 규칙으로 별점(색)을 고른다.
export function paintDots(ctx, grid, features, starMap, glowBlur, starsFor) {
  const { cell, cols, rows, owner, inset } = grid
  ctx.fillStyle = BOARD.bg
  ctx.fillRect(0, 0, grid.w, grid.h)

  // 같은 색끼리 모아서 한 번에 칠한다 (점이 수만 개라 이렇게 해야 빠르다).
  // 별점(0 = 안 가봄, 0.5 ~ 5)마다 붓 하나씩
  const keys = features.map((f) => (starsFor ? starsFor(f) : starsOf(starMap, f.properties.id)))
  const levels = [0, ...STAR_VALUES]
  const batches = { sea: new Path2D(), ...Object.fromEntries(levels.map((s) => [s, new Path2D()])) }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = owner[r * cols + c]
      const x = (c + 0.5) * cell
      const y = (r + 0.5) * cell
      const p = i < 0 ? batches.sea : batches[keys[i]]
      const radius = cell * (i < 0 ? 0.17 : 0.38)
      p.moveTo(x + radius, y)
      p.arc(x, y, radius, 0, Math.PI * 2)
    }
  }
  ctx.fillStyle = BOARD.sea
  ctx.fill(batches.sea)
  for (const stars of levels) {
    const color = colorOf(stars)
    ctx.fillStyle = color
    if (glows(stars)) {
      // 네온사인처럼 살짝 빛이 번지게
      ctx.shadowColor = color
      ctx.shadowBlur = glowBlur
    }
    ctx.fill(batches[stars])
    ctx.shadowBlur = 0
  }

  // 울릉도·독도 상자 테두리 (점선)
  // (공유 이미지처럼 점이 큰 그림에서는 선도 조금 굵게)
  const line = Math.max(1, Math.round(cell / 7))
  ctx.strokeStyle = NONE_COLOR
  ctx.setLineDash([3 * line, 3 * line])
  ctx.lineWidth = line
  ctx.strokeRect(Math.round(inset.x) + 0.5, Math.round(inset.y) + 0.5, inset.w, inset.h)
  ctx.setLineDash([])
}

// 위에 덧그리는 그림: 마우스를 올린 지역 / 고른 지역의 점에 흰 고리.
export function drawOverlay(canvas, grid, rings) {
  const { ctx } = fit(canvas, grid.w, grid.h)
  const { cell, cols, cellsOf } = grid
  for (const { index, strong } of rings) {
    if (index < 0) continue
    ctx.strokeStyle = strong ? '#FFFFFF' : 'rgba(255,255,255,0.75)'
    ctx.lineWidth = strong ? 1.6 : 1.1
    const p = new Path2D()
    for (const k of cellsOf[index]) {
      const x = ((k % cols) + 0.5) * cell
      const y = (Math.floor(k / cols) + 0.5) * cell
      p.moveTo(x + cell * 0.52, y)
      p.arc(x, y, cell * 0.52, 0, Math.PI * 2)
    }
    ctx.stroke(p)
  }
}
