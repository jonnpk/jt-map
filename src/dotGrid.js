import * as d3 from 'd3'
import { BOARD, STAR_VALUES, colorOf, glows, noneColor, starsOf } from './visitStatus.js'

// ─────────────────────────────────────────────────────────────
// 도트 지도의 원리: 화면 위에 모눈종이(격자)를 깔고,
// 칸마다 "이 칸의 한가운데가 어느 시·군 안에 있지?"를 물어서
// 그 시·군의 색으로 점을 하나 찍는다. 바다 칸에는 아주 흐린 점을 찍는다.
// ─────────────────────────────────────────────────────────────

const ULLEUNG_ID = '47940' // 울릉군: 본토와 멀어서 오른쪽 위 작은 상자(인셋)에 따로 그린다
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

// 화면 폭 분기점 (App.css의 @media와 같은 값)
//  - 700px 미만: 휴대폰 / 700 ~ 1,099px: 좁은 PC·태블릿 (작은 카드) / 1,100px 이상: PC
export const MOBILE_MAX = 700
export const MID_MAX = 1100

// 왼쪽 위 정보 카드가 차지하는 폭 = 왼쪽 여백 + 카드 폭 (App.css의 .hud-top과 같은 값)
const CARD_RIGHT = { mid: 24 + 260, pc: 48 + 330 }
// 좁은 PC 화면에서 카드 아래 끝 (위 여백 + 카드 높이). 검색칸이 있으면 카드가 더 길다.
const MID_CARD_BOTTOM = { search: 24 + 240, plain: 24 + 190 }
const MID_LEGEND_SPACE = 180 // 좁은 PC 화면에서 왼쪽 아래 범례 카드 자리 (화면 아래에서부터)

// 화면 크기에 따라 지도가 들어갈 자리와 점 간격을 정한다.
// search: 휴대폰 위쪽에 검색칸 줄이 있으면(공개 화면) 그만큼 지도를 아래로 내린다.
export function makeLayout(w, h, { search = false } = {}) {
  const mobile = w < MOBILE_MAX
  if (mobile) {
    const top = search ? 136 : 84 // 위쪽 숫자 줄 (+ 검색칸)
    const bottom = 64 // 아래쪽 범례 줄
    const rect = { x: 10, y: top, w: w - 70, h: h - top - bottom }
    return { mobile, rect, cell: clamp(Math.round(rect.h / 104), 4, 6), insetSize: [80, 52] }
  }
  // PC: 지도가 왼쪽 위 정보 카드 밑으로 들어가지 않게 한다.
  // 넓은 화면은 예전처럼 화면 폭의 27% 지점부터 그리고, 오른쪽 23%는 울릉도·독도 상자 자리로 남긴다.
  const insetSize = [150, 92]
  const midScreen = w < MID_MAX
  const left = Math.max(w * 0.27, CARD_RIGHT[midScreen ? 'mid' : 'pc'] + 24)
  const right = w - Math.max(w * 0.23, insetSize[0] + 48)
  const beside = { rect: { x: left, y: 30, w: Math.max(120, right - left), h: h - 60 } }
  if (!midScreen) return { mobile, ...beside, insetSize }

  // 좁은 PC·태블릿: 자리 세 곳 중 지도가 가장 크게 들어가는 쪽을 고른다 (buildGrid가 재 본다).
  //  - beside: 카드 오른쪽, 울릉도·독도 상자는 지도 오른쪽 (가로로 아주 긴 창)
  //  - wide  : 카드 오른쪽 화면 끝까지 꽉 채우고, 울릉도·독도 상자는 오른쪽 아래 바다 자리로
  //            (700px 안팎 창에서 오른쪽 상자 자리 때문에 지도가 너무 작아지던 것을 고침, 2026-12-15)
  //  - below : 카드 아래, 화면 폭 전체. 울릉도·독도 상자는 카드 오른쪽 빈자리로.
  // wide는 다른 자리보다 확실히(5% 넘게) 클 때만 고른다. 비슷하면 상자가 지도 옆에 붙는 쪽이 보기 좋아서.
  const midInset = [120, 74]
  const wideLeft = CARD_RIGHT.mid + 24
  const wide = {
    rect: { x: wideLeft, y: 24, w: Math.max(120, w - wideLeft - 24), h: h - 48 },
    inset: { x: w - midInset[0] - 24, y: h - midInset[1] - 44 },
    weight: 0.95,
  }
  const top = MID_CARD_BOTTOM[search ? 'search' : 'plain'] + 20
  const below = {
    rect: { x: 24, y: top, w: w - 48, h: Math.max(120, h - top - MID_LEGEND_SPACE) },
    inset: { x: w - midInset[0] - 24, y: 24 },
  }
  return { mobile, candidates: [beside, wide, below], insetSize: midInset }
}

// 확대했을 때 점 간격이 커지는 정도. 지도가 4배 커지면 점은 2배(√4)만 커지고,
// 나머지는 점 개수가 늘어나서 시·군 모양이 더 자세해진다 (네이버 지도가 확대하면 골목이 보이는 것처럼).
const ZOOM_DOT_POWER = 0.5

// 격자 만들기: 칸마다 주인(지역 번호)을 정해 둔다. 화면 크기나 확대 정도가 바뀔 때만 다시 계산한다.
// layout을 주면 그 자리·점 간격을 쓴다 (공유 이미지처럼 화면이 아닌 그림을 만들 때).
// view: 확대·이동 상태 { k: 배율, x, y: 옮긴 거리 }. 없으면 전국이 다 보이는 기본 화면.
export function buildGrid(features, w, h, layout = makeLayout(w, h), view = null) {
  const L = layout
  const ul = features.findIndex((f) => f.properties.id === ULLEUNG_ID)
  const main = { type: 'FeatureCollection', features: features.filter((_, i) => i !== ul) }

  // 위도·경도 → 화면 좌표로 바꾸는 "펜". 자리(rect)에 지도가 꽉 차게 크기를 맞춘다.
  const fit = (r) => d3.geoMercator().fitExtent([[r.x, r.y], [r.x + r.w, r.y + r.h]], main)
  // 자리 후보가 여럿이면 지도가 가장 크게 그려지는 곳을 고른다
  const spot = L.candidates
    ? L.candidates.reduce((a, b) => {
        const score = (c) => fit(c.rect).scale() * (c.weight ?? 1)
        return score(b) > score(a) ? b : a
      })
    : L
  const projection = fit(spot.rect)
  const [[, top], [right, bottom]] = d3.geoPath(projection).bounds(main)
  // 점 간격: 정해 준 값이 없으면 실제로 그려진 지도 높이에 맞춘다 (지도가 작으면 점도 촘촘하게)
  const baseCell = L.cell ?? clamp(Math.round((bottom - top) / 105), 5, 9)
  const V = view ?? { k: 1, x: 0, y: 0 }
  const cell = V.k === 1 ? baseCell : Math.round(baseCell * V.k ** ZOOM_DOT_POWER)

  // 울릉도·독도 상자: 본토 오른쪽 위 (자리마다 따로 정해 둔 곳이 있으면 거기)
  const [iw, ih] = L.insetSize
  const box = L.mobile
    ? { x: w - iw - 10, y: spot.rect.y + 8, w: iw, h: ih }
    : spot.inset
      ? { ...spot.inset, w: iw, h: ih }
      : { x: Math.min(right + 24, w - iw - 24), y: top + 60, w: iw, h: ih }
  const insetProjection =
    ul >= 0
      ? d3.geoMercator().fitExtent([[box.x + 8, box.y + 18], [box.x + box.w * 0.55, box.y + box.h - 8]], features[ul])
      : null

  // 확대·이동: 돋보기를 대듯 모든 좌표를 k배 키우고 (x, y)만큼 옮긴다.
  const zoomed = (p) => {
    const [tx, ty] = p.translate()
    return p.scale(p.scale() * V.k).translate([tx * V.k + V.x, ty * V.k + V.y])
  }
  const path = d3.geoPath(zoomed(projection))
  const insetPath = insetProjection ? d3.geoPath(zoomed(insetProjection)) : null
  const inset = { x: box.x * V.k + V.x, y: box.y * V.k + V.y, w: box.w * V.k, h: box.h * V.k }
  // 지도 데이터에 독도 모양이 없어서, 상자 안 오른쪽에 점 하나로 직접 표시한다 (울릉군 소속).
  const dokdo = [inset.x + inset.w * 0.8, inset.y + inset.h * 0.62]
  const pathOf = (i) => (i === ul ? insetPath : path)

  const cols = Math.floor(w / cell)
  const rows = Math.floor(h / cell)
  const ctx = document.createElement('canvas').getContext('2d')
  const boxes = features.map((f, i) => pathOf(i).bounds(f))
  // 확대해서 화면 밖으로 나간 지역은 모양을 만들지 않는다 (확대했을 때 빨라지게)
  const onScreen = ([[x0, y0], [x1, y1]]) => x1 >= 0 && y1 >= 0 && x0 <= w && y0 <= h
  const shapes = features.map((f, i) => (onScreen(boxes[i]) ? new Path2D(pathOf(i)(f) || '') : null))

  // 칸마다 주인 정하기 (-1 = 바다)
  const owner = new Int16Array(cols * rows).fill(-1)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * cell
      const y = (r + 0.5) * cell
      for (let i = 0; i < features.length; i++) {
        const [[x0, y0], [x1, y1]] = boxes[i]
        if (!shapes[i] || x < x0 || x > x1 || y < y0 || y > y1) continue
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

  return { ...L, rect: spot.rect, cell, w, h, cols, rows, owner, cellsOf, centroids, inset, dokdo, view: V }
}

// (x, y) 위치의 지역 번호. 바다 위라면 radius 칸 안에서 가장 가까운 지역을 "자석처럼" 잡는다.
// 광명·과천처럼 점이 1~3개뿐인 작은 도시도 고르기 쉽게 하려는 것.
// ok(지역 번호)를 주면 그 검사를 통과한 지역만 고른다 (범례 별점 거르기 중엔 빛나는 지역만).
export function regionAt(grid, x, y, radius = 2, ok = null) {
  const { cell, cols, rows, owner } = grid
  const c0 = Math.floor(x / cell)
  const r0 = Math.floor(y / cell)
  if (c0 < 0 || r0 < 0 || c0 >= cols || r0 >= rows) return -1
  const here = owner[r0 * cols + c0]
  // 지역 점 위를 정확히 눌렀으면 그 지역. 단, 고를 수 없는(어둡게 꺼진) 지역이면 아무것도 안 고른다
  // (옆의 빛나는 지역이 대신 골라지면 "안 누른 곳이 눌렸다"로 느껴지니까)
  if (here >= 0) return !ok || ok(here) ? here : -1
  let best = -1
  let bestD = Infinity
  for (let r = r0 - radius; r <= r0 + radius; r++) {
    for (let c = c0 - radius; c <= c0 + radius; c++) {
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue
      const i = owner[r * cols + c]
      const d = (c - c0) ** 2 + (r - r0) ** 2
      if (i >= 0 && d < bestD && (!ok || ok(i))) {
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
// - focus: 범례에서 고른 별점 (0 = 고르지 않음). 그 별점인 지역만 빛나고 나머지는 어둡게.
// - dark: true면 가본 곳도 모두 '안 가봄' 색으로 (첫 화면 등장 애니메이션이 하나씩 켜기 전 상태)
export function drawBase(canvas, grid, features, starMap, { focus = 0, dark = false } = {}) {
  const { ctx, dpr } = fit(canvas, grid.w, grid.h)
  paintDots(ctx, grid, features, starMap, 6 * dpr, dark ? () => 0 : undefined, focus)
}

// 별점 거르기 중일 때 고르지 않은 지역 색: '안 가봄'보다도 한 단계 어둡게 (불 꺼진 전광판)
const DIM_COLOR = '#151814'

// 점 찍기 (화면 지도와 공유 이미지가 함께 쓴다).
// glowBlur: 5점 점의 빛번짐 크기. starsFor를 주면 방문 기록 대신 그 규칙으로 별점(색)을 고른다.
// focus: 이 별점인 지역만 빛번짐을 주고, 나머지 지역은 어둡게 (0이면 평소대로)
export function paintDots(ctx, grid, features, starMap, glowBlur, starsFor, focus = 0) {
  const { cell, cols, rows, owner, inset } = grid
  ctx.fillStyle = BOARD.bg
  ctx.fillRect(0, 0, grid.w, grid.h)

  // 같은 색끼리 모아서 한 번에 칠한다 (점이 수만 개라 이렇게 해야 빠르다).
  // 별점(0 = 안 가봄, 0.5 ~ 5)마다 붓 하나씩 + 거르기 중 어둡게 칠할 붓(dim)
  const keys = features.map((f) => {
    const s = starsFor ? starsFor(f) : starsOf(starMap, f.properties.id)
    return focus && s !== focus ? 'dim' : s
  })
  const levels = ['dim', 0, ...STAR_VALUES]
  const batches = { sea: new Path2D(), ...Object.fromEntries(levels.map((s) => [s, new Path2D()])) }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = owner[r * cols + c]
      const x = (c + 0.5) * cell
      const y = (r + 0.5) * cell
      const p = i < 0 ? batches.sea : batches[keys[i]]
      const radius = cell * (i < 0 ? (BOARD.seaR ?? 0.17) : 0.38)
      p.moveTo(x + radius, y)
      p.arc(x, y, radius, 0, Math.PI * 2)
    }
  }
  ctx.fillStyle = BOARD.sea
  ctx.fill(batches.sea)
  for (const stars of levels) {
    const color = stars === 'dim' ? DIM_COLOR : colorOf(stars)
    ctx.fillStyle = color
    if (glows(stars) || (focus && stars === focus)) {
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
  ctx.strokeStyle = noneColor()
  ctx.setLineDash([3 * line, 3 * line])
  ctx.lineWidth = line
  ctx.strokeRect(Math.round(inset.x) + 0.5, Math.round(inset.y) + 0.5, inset.w, inset.h)
  ctx.setLineDash([])
}

// 첫 화면 등장 애니메이션: 지역 몇 곳의 점만 골라서 덧칠한다 (전광판 전구에 하나씩 불이 들어오듯).
// list: [{ index: 지역 번호, color, glow }] — 바탕 전체를 다시 그리지 않아서 1초에 60번 해도 가볍다.
export function paintRegions(canvas, grid, list) {
  const ctx = canvas.getContext('2d') // drawBase가 맞춰 둔 화면 선명도(dpr) 설정이 그대로 남아 있다
  const dpr = window.devicePixelRatio || 1
  const { cell, cols, cellsOf } = grid
  for (const { index, color, glow } of list) {
    const wipe = new Path2D()
    const dots = new Path2D()
    for (const k of cellsOf[index]) {
      const x = ((k % cols) + 0.5) * cell
      const y = (Math.floor(k / cols) + 0.5) * cell
      wipe.rect(x - cell / 2, y - cell / 2, cell, cell)
      dots.moveTo(x + cell * 0.38, y)
      dots.arc(x, y, cell * 0.38, 0, Math.PI * 2)
    }
    // 원래 있던 점을 바탕색으로 지우고 새 색으로 찍는다 (테두리에 회색이 비치지 않게)
    ctx.fillStyle = BOARD.bg
    ctx.fill(wipe)
    ctx.fillStyle = color
    if (glow) {
      ctx.shadowColor = color
      ctx.shadowBlur = 6 * dpr
    }
    ctx.fill(dots)
    ctx.shadowBlur = 0
  }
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
