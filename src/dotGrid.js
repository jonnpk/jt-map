import * as d3 from 'd3'
import { BOARD, colorOf, glows, levels, noneColor, starsOf } from './visitStatus.js'

// ─────────────────────────────────────────────────────────────
// 도트 지도의 원리: 화면 위에 모눈종이(격자)를 깔고,
// 칸마다 "이 칸의 한가운데가 어느 시·군 안에 있지?"를 물어서
// 그 시·군의 색으로 점을 하나 찍는다. 바다 칸에는 아주 흐린 점을 찍는다.
// ─────────────────────────────────────────────────────────────

const ULLEUNG_ID = '47940' // 울릉군: 본토와 멀어서 오른쪽 위 작은 상자(인셋)에 따로 그린다
const SEOUL_ID = '11000'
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
// 오른쪽 위 확대·축소 버튼(+ − 전국) 자리 (App.css .zoom-ctrl과 같은 값). 울릉도·독도 상자가 이 아래로 들어가지 않게 한다.
//  PC·태블릿: 오른쪽 여백 + 버튼 폭 + 틈. 휴대폰: 버튼은 울릉도 상자 바로 아래 오른쪽 빈 줄(지도 자리 오른쪽 60px)에 선다.
const ZOOM_FAB = { mid: 24 + 34 + 12, pc: 48 + 34 + 12 }
export const MOBILE_INSET_TOP = 8 // 휴대폰 울릉도 상자: 지도 자리 맨 위에서 이만큼 아래
export const MOBILE_FAB = { w: 40, h: 40 * 3 + 4 * 2 } // 휴대폰 확대·축소 버튼 세 개를 세운 크기

// 화면 크기에 따라 지도가 들어갈 자리와 점 간격을 정한다.
// search: 휴대폰 위쪽에 검색칸 줄이 있으면(공개 화면) 그만큼 지도를 아래로 내린다.
export function makeLayout(w, h, { search = false } = {}) {
  const mobile = w < MOBILE_MAX
  if (mobile) {
    const top = search ? 136 : 84 // 위쪽 숫자 줄 (+ 검색칸)
    const bottom = 64 // 아래쪽 범례 줄
    const rect = { x: 10, y: top, w: w - 70, h: h - top - bottom }
    // 서울 25개 구: 휴대폰은 지도 옆 상자 대신, 서울을 누르면 뜨는 서울 팝업에 그린다
    // (2026-12-16 JONN 요청, src/SeoulPopup.jsx). 그래서 휴대폰 자리에는 서울 상자 설정이 없다.
    return { mobile, rect, cell: clamp(Math.round(rect.h / 104), 4, 6), insetSize: [80, 52] }
  }
  // PC: 지도가 왼쪽 위 정보 카드 밑으로 들어가지 않게 한다.
  // 넓은 화면은 예전처럼 화면 폭의 27% 지점부터 그리고, 오른쪽 23%는 울릉도·독도 상자 자리로 남긴다.
  const insetSize = [150, 92]
  const midScreen = w < MID_MAX
  const fab = ZOOM_FAB[midScreen ? 'mid' : 'pc']
  // 서울 상자 폭 (여행·짬뽕 모드 모두). 오른쪽 위 확대·축소 버튼(세 개 높이 110px) 자리는 피한다.
  const fabBottom = (midScreen ? 24 : 48) + 110 + 12
  const seoul = { ...(midScreen ? { min: 130, max: 220 } : { min: 150, max: 280 }), blocks: [[w - fab, 0, w, fabBottom]] }
  const left = Math.max(w * 0.27, CARD_RIGHT[midScreen ? 'mid' : 'pc'] + 24)
  const right = w - Math.max(w * 0.23, insetSize[0] + 48)
  const beside = { rect: { x: left, y: 30, w: Math.max(120, right - left), h: h - 60 }, insetMaxX: w - insetSize[0] - fab }
  if (!midScreen) return { mobile, ...beside, insetSize, seoul }

  // 좁은 PC·태블릿: 자리 세 곳 중 지도가 가장 크게 들어가는 쪽을 고른다 (buildGrid가 재 본다).
  //  - beside: 카드 오른쪽, 울릉도·독도 상자는 지도 오른쪽 (가로로 아주 긴 창)
  //  - wide  : 카드 오른쪽 화면 끝까지 꽉 채우고, 울릉도·독도 상자는 오른쪽 아래 바다 자리로
  //            (700px 안팎 창에서 오른쪽 상자 자리 때문에 지도가 너무 작아지던 것을 고침, 2026-12-15)
  //  - below : 카드 아래, 화면 폭 전체. 울릉도·독도 상자는 카드 오른쪽 빈자리로.
  // wide는 다른 자리보다 확실히(5% 넘게) 클 때만 고른다. 비슷하면 상자가 지도 옆에 붙는 쪽이 보기 좋아서.
  const midInset = [120, 74]
  beside.insetMaxX = w - midInset[0] - fab // 좁은 화면은 상자가 작다
  const wideLeft = CARD_RIGHT.mid + 24
  const wide = {
    rect: { x: wideLeft, y: 24, w: Math.max(120, w - wideLeft - 24), h: h - 48 },
    inset: { x: w - midInset[0] - 24, y: h - midInset[1] - 44 },
    weight: 0.95,
  }
  const top = MID_CARD_BOTTOM[search ? 'search' : 'plain'] + 20
  const below = {
    rect: { x: 24, y: top, w: w - 48, h: Math.max(120, h - top - MID_LEGEND_SPACE) },
    inset: { x: w - midInset[0] - fab, y: 24 }, // 오른쪽 위 확대·축소 버튼 왼쪽
  }
  return { mobile, candidates: [beside, wide, below], insetSize: midInset, seoul }
}

// 확대했을 때 점 간격이 커지는 정도. 지도가 4배 커지면 점은 2배(√4)만 커지고,
// 나머지는 점 개수가 늘어나서 시·군 모양이 더 자세해진다 (네이버 지도가 확대하면 골목이 보이는 것처럼).
const ZOOM_DOT_POWER = 0.5

// 격자 만들기: 칸마다 주인(지역 번호)을 정해 둔다. 화면 크기나 확대 정도가 바뀔 때만 다시 계산한다.
// layout을 주면 그 자리·점 간격을 쓴다 (공유 이미지처럼 화면이 아닌 그림을 만들 때).
// view: 확대·이동 상태 { k: 배율, x, y: 옮긴 거리 }. 없으면 전국이 다 보이는 기본 화면.
// features 에 서울 구(properties.gu)가 섞여 있으면 서울 상자를 만들어 그 안에 그린다 (src/seoulGu.js).
export function buildGrid(features, w, h, layout = makeLayout(w, h), view = null) {
  const L = layout
  const ul = features.findIndex((f) => f.properties.id === ULLEUNG_ID)
  const isGu = features.map((f) => !!f.properties.gu)
  const guList = { type: 'FeatureCollection', features: features.filter((_, i) => isGu[i]) }
  const main = { type: 'FeatureCollection', features: features.filter((_, i) => i !== ul && !isGu[i]) }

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
    ? { x: w - iw - 10, y: spot.rect.y + MOBILE_INSET_TOP, w: iw, h: ih }
    : spot.inset
      ? { ...spot.inset, w: iw, h: ih }
      : { x: Math.min(right + 24, spot.insetMaxX ?? w - iw - 24), y: top + 60, w: iw, h: ih }
  const insetProjection =
    ul >= 0
      ? d3.geoMercator().fitExtent([[box.x + 8, box.y + 18], [box.x + box.w * 0.55, box.y + box.h - 8]], features[ul])
      : null

  // 서울 상자 (짬뽕 모드): 자리가 모자라면 만들지 않는다 (그때 구는 검색·서울 카드로만 고른다)
  const placed = guList.features.length && L.seoul ? seoulBox(L, spot, projection, main, box, w, h) : null
  const sbox = placed?.box ?? null
  const seoulProjection = sbox
    ? d3.geoMercator().fitExtent([[sbox.x + 6, sbox.y + 22], [sbox.x + sbox.w - 6, sbox.y + sbox.h - 6]], guList)
    : null

  // 확대·이동: 돋보기를 대듯 모든 좌표를 k배 키우고 (x, y)만큼 옮긴다.
  const zoomed = (p) => {
    const [tx, ty] = p.translate()
    return p.scale(p.scale() * V.k).translate([tx * V.k + V.x, ty * V.k + V.y])
  }
  const path = d3.geoPath(zoomed(projection))
  const insetPath = insetProjection ? d3.geoPath(zoomed(insetProjection)) : null
  const seoulPath = seoulProjection ? d3.geoPath(zoomed(seoulProjection)) : null
  const zoomBox = (b) => ({ x: b.x * V.k + V.x, y: b.y * V.k + V.y, w: b.w * V.k, h: b.h * V.k })
  const inset = zoomBox(box)
  const seoul = sbox ? zoomBox(sbox) : null
  // 지도 데이터에 독도 모양이 없어서, 상자 안 오른쪽에 점 하나로 직접 표시한다 (울릉군 소속).
  const dokdo = [inset.x + inset.w * 0.8, inset.y + inset.h * 0.62]
  // 서울 상자가 없으면 구는 그리지 않는다 (빈 모양)
  const nowhere = d3.geoPath(d3.geoIdentity().scale(0).translate([-99, -99]))
  const pathOf = (i) => (i === ul ? insetPath : isGu[i] ? (seoulPath ?? nowhere) : path)

  const cols = Math.floor(w / cell)
  const rows = Math.floor(h / cell)
  const ctx = document.createElement('canvas').getContext('2d')
  const boxes = features.map((f, i) => pathOf(i).bounds(f))
  // 확대해서 화면 밖으로 나간 지역은 모양을 만들지 않는다 (확대했을 때 빨라지게)
  const onScreen = ([[x0, y0], [x1, y1]]) => x1 >= 0 && y1 >= 0 && x0 <= w && y0 <= h
  const shapes = features.map((f, i) => (onScreen(boxes[i]) ? new Path2D(pathOf(i)(f) || '') : null))

  // 칸마다 주인 정하기 (-1 = 바다)
  const owner = new Int16Array(cols * rows).fill(-1)
  // 서울 상자 안 칸은 서울 구만 찍는다 (상자 밑에 깔린 작은 섬 점이 섞이지 않게)
  // (꼭 true/false로: 상자가 없을 때 null이 나오면 아래 비교가 모든 지역을 건너뛴다)
  const inSeoul = (x, y) => !!seoul && x > seoul.x && y > seoul.y && x < seoul.x + seoul.w && y < seoul.y + seoul.h
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * cell
      const y = (r + 0.5) * cell
      const boxOnly = inSeoul(x, y)
      for (let i = 0; i < features.length; i++) {
        if (boxOnly !== isGu[i]) continue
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
    if (!has[i] && k >= 0 && (!isGu[i] || seoul)) owner[k] = i
  })
  if (ul >= 0) {
    const k = cellAt(...dokdo)
    if (k >= 0) owner[k] = ul
  }

  // 지역별로 자기 칸 목록 (강조 고리를 그릴 때 쓴다)
  const cellsOf = features.map(() => [])
  owner.forEach((i, k) => i >= 0 && cellsOf[i].push(k))

  // 서울 상자와 전국 지도의 서울을 잇는 점선 (서울 점 가운데 → 상자 가장자리)
  const si = seoul && placed.link ? features.findIndex((f) => f.properties.id === SEOUL_ID) : -1
  const seoulLink = si >= 0 ? [centroids[si], edgeToward(seoul, centroids[si])] : null

  // 시·도 경계선 (계단 선): 바로 옆(오른쪽·아래) 점과 시·도가 다르면, 두 점 사이 틈에 짧은 선 한 토막.
  // 비유: 바둑판 줄눈. 토막들이 이어져 계단 모양 경계선이 되고, 점 사이 틈으로만 지나가서 점을 가리지 않는다.
  // [x, y, 세로?] = 토막 가운데 자리. 서울 상자 안에서는 구와 구 사이에 같은 선이 생긴다.
  // 서울 상자 안 구 경계는 상자가 점 GU_LINE_DOTS개 넘게 넓을 때만 (휴대폰처럼 상자가 작으면 25개 구 선이
  // 거미줄처럼 촘촘해져서 뺀다. 휴대폰도 확대해서 상자가 커지면 나타난다). 선 색도 도 경계보다 옅게.
  const guLines = !!seoul && seoul.w / cell >= GU_LINE_DOTS
  const sidoOf = features.map((f) => sidoKey(f, guLines))
  const borders = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = owner[r * cols + c]
      if (a < 0) continue
      const right = c + 1 < cols ? owner[r * cols + c + 1] : -1
      const down = r + 1 < rows ? owner[(r + 1) * cols + c] : -1
      // 마지막 값: 구와 구 사이 선인지 (옅은 색으로 긋는다)
      if (right >= 0 && sidoOf[right] !== sidoOf[a]) borders.push([(c + 1) * cell, (r + 0.5) * cell, true, isGu[a] && isGu[right]])
      if (down >= 0 && sidoOf[down] !== sidoOf[a]) borders.push([(c + 0.5) * cell, (r + 1) * cell, false, isGu[a] && isGu[down]])
    }
  }

  return { ...L, rect: spot.rect, cell, w, h, cols, rows, owner, cellsOf, centroids, inset, dokdo, seoul, seoulLink, view: V, borders }
}

// 서울 카드 지도 (휴대폰 짬뽕 모드, src/SeoulMap.jsx): 서울 25개 구만 작은 격자에 찍는다.
// 전국 격자(buildGrid)와 같은 모양의 결과를 돌려줘서 점 찍기·고리·경계선·누르기를 그대로 같이 쓴다.
// rect: 지도가 들어갈 자리, cell: 점 간격. 구와 구 사이에는 옅은 계단 선.
export function buildMiniGrid(features, w, h, rect, cell) {
  const projection = d3.geoMercator().fitExtent(
    [[rect.x, rect.y], [rect.x + rect.w, rect.y + rect.h]],
    { type: 'FeatureCollection', features },
  )
  const path = d3.geoPath(projection)
  const cols = Math.floor(w / cell)
  const rows = Math.floor(h / cell)
  const ctx = document.createElement('canvas').getContext('2d')
  const boxes = features.map((f) => path.bounds(f))
  const shapes = features.map((f) => new Path2D(path(f) || ''))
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
  const centroids = features.map((f) => path.centroid(f))
  const cellsOf = features.map(() => [])
  owner.forEach((i, k) => i >= 0 && cellsOf[i].push(k))
  // 점이 하나도 안 잡힌 작은 구는 가운데 칸 하나를 준다
  features.forEach((_, i) => {
    if (cellsOf[i].length) return
    const c = Math.floor(centroids[i][0] / cell)
    const r = Math.floor(centroids[i][1] / cell)
    if (c >= 0 && r >= 0 && c < cols && r < rows && owner[r * cols + c] < 0) {
      owner[r * cols + c] = i
      cellsOf[i].push(r * cols + c)
    }
  })
  const borders = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = owner[r * cols + c]
      if (a < 0) continue
      const right = c + 1 < cols ? owner[r * cols + c + 1] : -1
      const down = r + 1 < rows ? owner[(r + 1) * cols + c] : -1
      if (right >= 0 && right !== a) borders.push([(c + 1) * cell, (r + 0.5) * cell, true, true])
      if (down >= 0 && down !== a) borders.push([(c + 0.5) * cell, (r + 1) * cell, false, true])
    }
  }
  return { mobile: true, rect, cell, w, h, cols, rows, owner, cellsOf, centroids, inset: null, seoul: null, borders }
}

// 상자 가장자리 중 점 p 쪽으로 가장 가까운 곳
function edgeToward(b, [px, py]) {
  return [clamp(px, b.x, b.x + b.w), clamp(py, b.y, b.y + b.h)]
}

// 짬뽕 모드 서울 상자 자리 정하기 (확대 전 기준 좌표). 서울 모양은 가로:세로 ≈ 1.2:1, 위 20px은 이름표.
// 비유: 바닷가에 돗자리 펴기. 땅(지도)·카드·울릉도 상자를 피해서, 펼 수 있는 가장 큰 돗자리를
// 서울에서 가장 가까운 곳에 편다. 자리가 너무 좁으면(아주 작은 휴대폰) 상자를 만들지 않는다.
//  1) 지도를 작은 그림으로 한 번 칠해서 땅인 칸을 표시하고
//  2) 칸마다 "여기까지 땅이 몇 칸"을 미리 더해 두면 (누적 합) 네모 안에 땅이 있는지 바로 알 수 있다
// 같은 화면 크기면 다시 계산하지 않는다 (확대·축소할 때마다 상자가 움직이지 않게).
const SEOUL_RATIO = 0.82 // 세로 = 가로 × 이 값 + 이름표
const SPECK = 16 // 땅 조각이 이 칸 수보다 작으면 무시 (작은 섬)
let seoulCache = null

// 이어진 땅 조각마다 칸 수를 세서, 작은 조각은 지운다
function dropSpecks(blocked, cols, rows, min) {
  const seen = new Uint8Array(cols * rows)
  const stack = []
  for (let k0 = 0; k0 < cols * rows; k0++) {
    if (!blocked[k0] || seen[k0]) continue
    const part = []
    stack.push(k0)
    seen[k0] = 1
    while (stack.length) {
      const k = stack.pop()
      part.push(k)
      const x = k % cols
      for (const n of [k - cols, k + cols, x > 0 ? k - 1 : -1, x < cols - 1 ? k + 1 : -1]) {
        if (n >= 0 && n < cols * rows && blocked[n] && !seen[n]) {
          seen[n] = 1
          stack.push(n)
        }
      }
    }
    if (part.length < min) for (const k of part) blocked[k] = 0
  }
}
function seoulBox(L, spot, projection, main, ulBox, w, h) {
  const r = spot.rect
  const key = [w, h, r.x, r.y, r.w, r.h].join(',')
  if (seoulCache?.key === key) return seoulCache.value
  const S = L.seoul
  const step = L.mobile ? 4 : 6 // 칸 크기 (px)
  const cols = Math.ceil(w / step)
  const rows = Math.ceil(h / step)

  // 1) 땅 칸 칠하기 (작은 섬도 놓치지 않게 테두리도 굵게)
  const canvas = document.createElement('canvas')
  canvas.width = cols
  canvas.height = rows
  const ctx = canvas.getContext('2d')
  ctx.scale(1 / step, 1 / step)
  const p = new Path2D(d3.geoPath(projection)(main) || '')
  ctx.fill(p)
  ctx.lineWidth = step
  ctx.stroke(p)
  const px = ctx.getImageData(0, 0, cols, rows).data
  const blocked = new Uint8Array(cols * rows)
  for (let k = 0; k < cols * rows; k++) blocked[k] = px[k * 4 + 3] > 0 ? 1 : 0
  // 점 한두 개짜리 아주 작은 섬은 덮어도 된다 (상자 안 점은 서울 구만 찍으니까 섬 점이 섞이지 않는다)
  dropSpecks(blocked, cols, rows, SPECK)
  // 자리 밖·울릉도 상자·(휴대폰) 별점 줄·그릇 자리도 막는다
  const land = blocked
  const area = S.area ?? (r.x > 100 ? [r.x, 20, w - 20, h - 40] : [20, r.y, w - 20, r.y + r.h])
  const blocks = [...(S.blocks ?? []), [ulBox.x - 16, ulBox.y - 16, ulBox.x + ulBox.w + 16, ulBox.y + ulBox.h + 16]]
  if (!S.area && r.x <= 100) blocks.push([0, h - 340, 260, h]) // 좁은 화면 '아래' 자리: 왼쪽 아래 그릇·범례
  // PC·태블릿은 지역을 누르면 오른쪽에 정보 카드가 뜬다 (App.css .sheet-card). 상자가 카드에 가려지면
  // 구를 바꿔 누를 수 없으니 그 줄은 되도록 피한다. 자리가 없을 때만 카드 줄에도 둔다.
  const card = L.mobile ? null : [w - (L.seoul.max > 250 ? 48 + 320 : 24 + 290) - 16, 0, w, h]
  const seoul = main.features.find((f) => f.properties.id === SEOUL_ID)
  const [sx, sy] = seoul ? d3.geoPath(projection).centroid(seoul) : [w / 2, h / 2]
  const margin = L.mobile ? 1 : 2 // 땅에서 이만큼(칸) 띄운다
  const place = (list) => {
    const blocked = land.slice()
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cx = (x + 0.5) * step
        const cy = (y + 0.5) * step
        const out = cx < area[0] || cy < area[1] || cx > area[2] || cy > area[3]
        if (out || list.some(([x0, y0, x1, y1]) => cx > x0 && cy > y0 && cx < x1 && cy < y1)) blocked[y * cols + x] = 1
      }
    }
    // 2) 누적 합
    const sum = new Uint32Array((cols + 1) * (rows + 1))
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        sum[(y + 1) * (cols + 1) + x + 1] =
          blocked[y * cols + x] + sum[y * (cols + 1) + x + 1] + sum[(y + 1) * (cols + 1) + x] - sum[y * (cols + 1) + x]
      }
    }
    const free = (x0, y0, x1, y1) =>
      x0 >= 0 && y0 >= 0 && x1 <= cols && y1 <= rows &&
      sum[y1 * (cols + 1) + x1] - sum[y0 * (cols + 1) + x1] - sum[y1 * (cols + 1) + x0] + sum[y0 * (cols + 1) + x0] === 0
    // 3) 큰 상자부터: 들어가는 자리 중 서울에서 가장 가까운 곳
    for (let bw = S.max; bw >= S.min; bw -= step) {
      const bh = Math.round(bw * SEOUL_RATIO + 20)
      const cw = Math.ceil(bw / step) + margin * 2
      const ch = Math.ceil(bh / step) + margin * 2
      let best = null
      for (let y = 0; y + ch <= rows; y++) {
        for (let x = 0; x + cw <= cols; x++) {
          if (!free(x, y, x + cw, y + ch)) continue
          const b = { x: (x + margin) * step, y: (y + margin) * step, w: bw, h: bh }
          const d = Math.hypot(clamp(sx, b.x, b.x + b.w) - sx, clamp(sy, b.y, b.y + b.h) - sy)
          if (!best || d < best.d) best = { b, d }
        }
      }
      // 서울과 가까우면 (화면의 1/5 안) 서울에서 상자까지 점 줄을 잇는다
      if (best) return { box: best.b, link: best.d < Math.max(w, h) * 0.2 }
    }
    return null
  }
  const value = (card && place([...blocks, card])) || place(blocks)
  seoulCache = { key, value }
  return value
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
// colors: 지역 id → 색. 별점 대신 이 색으로 칠한다 (여행 모드 서울 구, src/seoulGu.js 의 GU_COLORS).
//         등장 애니메이션 전(dark)에는 다른 지역처럼 꺼 둔다.
export function drawBase(canvas, grid, features, starMap, { focus = 0, dark = false, colors = null } = {}) {
  const { ctx, dpr } = fit(canvas, grid.w, grid.h)
  paintDots(ctx, grid, features, starMap, 6 * dpr, dark ? () => 0 : undefined, focus, dark ? null : colors)
}

// 별점 거르기 중일 때 고르지 않은 지역 색: '안 가봄'보다도 한 단계 어둡게 (불 꺼진 전광판)
const DIM_COLOR = '#151814'

// 점 찍기 (화면 지도와 공유 이미지가 함께 쓴다).
// glowBlur: 5점 점의 빛번짐 크기. starsFor를 주면 방문 기록 대신 그 규칙으로 별점(색)을 고른다.
// focus: 이 별점인 지역만 빛번짐을 주고, 나머지 지역은 어둡게 (0이면 평소대로)
// colors: 지역 id → 색 (별점 대신 이 색, 빛번짐 없음. 별점 거르기 중엔 어둡게)
export function paintDots(ctx, grid, features, starMap, glowBlur, starsFor, focus = 0, colors = null) {
  const { cell, cols, rows, owner, inset } = grid
  ctx.fillStyle = BOARD.bg
  ctx.fillRect(0, 0, grid.w, grid.h)

  // 같은 색끼리 모아서 한 번에 칠한다 (점이 수만 개라 이렇게 해야 빠르다).
  // 별점(0 = 안 가봄, 0.5 ~ 5)마다 붓 하나씩 + 거르기 중 어둡게 칠할 붓(dim)
  const keys = features.map((f) => {
    const own = colors?.[f.properties.id]
    if (own) return focus ? 'dim' : own
    const s = starsFor ? starsFor(f) : starsOf(starMap, f.properties.id)
    return focus && s !== focus ? 'dim' : s
  })
  const own = colors ? [...new Set(keys.filter((k) => typeof k === 'string' && k !== 'dim'))] : []
  const steps = ['dim', 0, ...levels(), ...own]
  const batches = { sea: new Path2D(), ...Object.fromEntries(steps.map((s) => [s, new Path2D()])) }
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
  for (const stars of steps) {
    const color = stars === 'dim' ? DIM_COLOR : typeof stars === 'string' ? stars : colorOf(stars)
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
  if (inset) {
    ctx.strokeStyle = noneColor()
    ctx.setLineDash([3 * line, 3 * line])
    ctx.lineWidth = line
    ctx.strokeRect(Math.round(inset.x) + 0.5, Math.round(inset.y) + 0.5, inset.w, inset.h)
    ctx.setLineDash([])
  }

  // 짬뽕 모드 서울 상자: 짬뽕 빨강 점선 상자 + 전국 지도의 서울에서 상자까지 작은 점 줄
  if (grid.seoul) {
    const b = grid.seoul
    ctx.strokeStyle = colorOf(1) // 짬뽕 모드에만 있는 상자라 그릇 1개 색(어두운 빨강)
    ctx.setLineDash([3 * line, 3 * line])
    ctx.strokeRect(Math.round(b.x) + 0.5, Math.round(b.y) + 0.5, b.w, b.h)
    ctx.setLineDash([])
    if (grid.seoulLink) {
      const [[x0, y0], [x1, y1]] = grid.seoulLink
      const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / (cell * 1.2))
      const dots = new Path2D()
      for (let k = 2; k < n; k++) {
        const x = x0 + ((x1 - x0) * k) / n
        const y = y0 + ((y1 - y0) * k) / n
        dots.moveTo(x + cell * 0.16, y)
        dots.arc(x, y, cell * 0.16, 0, Math.PI * 2)
      }
      ctx.fillStyle = colorOf(1)
      ctx.fill(dots)
    }
  }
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

// 시·도 경계선 (2026-12-16, JONN이 3가지 시안 중 '계단 선'을 고름. 시안: 프로젝트 파일 boundary/).
// 지역이 어느 시·도인지: 광주는 2026년 7월부터 전남광주통합특별시 소속이지만, 지도에서는 다른 광역시처럼
// 광주만 따로 둘러싼다. 짬뽕 모드 서울 상자 안에서는 상자가 넉넉할 때만 구마다 따로 (구 경계선, 2026-12-16).
const BORDER_COLOR = 'rgba(170, 186, 164, 0.4)' // 회색빛 연두, 반투명: 라임 점보다 눈에 먼저 띄지 않게
const GU_BORDER_COLOR = 'rgba(170, 186, 164, 0.2)' // 서울 구 경계: 도 경계의 절반 밝기
// 여행 모드 서울 구 경계 (2026-12-18 JONN: 구 경계가 더 뚜렷하게): 구마다 색이 달라서 밝은 회백색 선
export const GU_LINE_TRAVEL = { color: 'rgba(236, 230, 232, 0.6)', width: 1.5 }
const GU_LINE_DOTS = 24 // 서울 상자 폭이 점 몇 개 이상일 때 구 경계를 긋나 (휴대폰 약 19~21개 → 안 그음, PC·태블릿 24~44개 → 그음)
function sidoKey(f, guLines) {
  const { gu, name, sido } = f.properties
  if (gu) return guLines ? `구-${f.properties.id}` : '서울특별시'
  return name === '광주' ? '광주' : sido
}

// 화면 지도: 점 캔버스 위 투명 필름 한 장(lines 캔버스)에 긋는다 (등장 애니메이션이 점을 덧칠해도 선은 그대로).
// 선 굵기는 화면 기준 1px라서 지도를 8배 확대해도 굵어지지 않는다.
// guStyle: 구 경계선을 다르게 긋고 싶을 때 { color, width } (휴대폰 서울 팝업: 더 밝고 굵게)
export function drawBorders(canvas, grid, guStyle = null) {
  const { ctx } = fit(canvas, grid.w, grid.h)
  strokeBorders(ctx, grid, 1, guStyle)
}

// 선 토막 긋기 (화면 지도와 공유 이미지가 함께 쓴다). width: 선 굵기(px)
export function strokeBorders(ctx, grid, width = 1, guStyle = null) {
  const half = grid.cell / 2
  const lines = { sido: new Path2D(), gu: new Path2D() }
  for (const [x, y, vertical, gu] of grid.borders) {
    const p = gu ? lines.gu : lines.sido
    if (vertical) {
      p.moveTo(x, y - half)
      p.lineTo(x, y + half)
    } else {
      p.moveTo(x - half, y)
      p.lineTo(x + half, y)
    }
  }
  ctx.save()
  ctx.lineWidth = width
  ctx.lineCap = 'square' // 토막 끝을 네모나게: 계단 모서리가 빈틈 없이 이어진다
  ctx.strokeStyle = BORDER_COLOR
  ctx.stroke(lines.sido)
  ctx.strokeStyle = guStyle?.color ?? GU_BORDER_COLOR
  ctx.lineWidth = guStyle?.width ?? width
  ctx.stroke(lines.gu)
  ctx.restore()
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
