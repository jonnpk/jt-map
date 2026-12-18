import { GU_LINE_TRAVEL, buildGrid, buildMiniGrid, paintDots, strokeBorders } from './dotGrid.js'
import { makeRegions, rewind } from './regions.js'
import {
  BOARD,
  colorOf,
  getPalette,
  glows,
  hpCells,
  levelMax,
  levels,
  noneColor,
  setPalette,
  starText,
  starsOf,
  summarize,
} from './visitStatus.js'
import { JJ_SUBTITLE, PLACES_TITLE, SEOUL_BOX_SUB, TRAVEL_SUBTITLE, VISIT_RATE_LABEL } from './texts.js'
import { BOWL_MAX, JJ_PALETTE, MEANDER, MENUS, MINI_BOWL, MENU_COLORS, bowlName, menuLabel, normalizeBowls } from './jjamppong.js'
import { GU_COLORS, SEOUL_ID, isSeoulGu, loadSeoulGu } from './seoulGu.js'
import { SCENE_H, SCENE_W, drawRiderFrame } from './Rider.jsx'
import { STAR_PIXELS } from './Stars.jsx'
import { CATEGORY_COLORS, categoryLabel, countByCategory } from './places.js'
import { cityUrl, readableUrl } from './cityLink.js'
import { STEAM_FROM, soupPainter } from './soupFx.js'

// ─────────────────────────────────────────────────────────────
// 공유용 그림 만들기.
// 화면에 보이는 사이트를 "사진 한 장"으로 다시 그린다 (2026-12-17 JONN: 사이트 비주얼을 최대한 그대로).
//  - feed  : 인스타 피드 (세로 4:5, 1080×1350)
//  - story : 인스타 스토리 (세로 9:16, 1080×1920)
//    PC 화면처럼: 왼쪽 위 정보 카드(로고·큰 숫자·여정·진행 바) + 왼쪽 아래 범례 카드(별점별 지역 수 점 막대)
//    + 범례 카드에 올라탄 JONN + 굵은 도트 지도(별점 색·5점 빛번짐·시·도 경계선).
//    짬뽕 모드는 카드 윗변 번개무늬 띠, 바다 = 국물 물결과 건더기, 서울 25개 구 상자 (사이트와 같다).
//  - city  : 도시 카드 (options.city 가 있을 때, feed·story 판형). 사이트에서 도시를 누른 모습 그대로:
//            그 도시로 확대한 큰 점 지도(흰 고리) + 아래에서 올라온 도시 카드(이름·별·장소 목록) (아래 drawCity)
//  - og    : 카톡 등에 링크를 붙이면 뜨는 미리보기 (가로 1200×630).
//            실제 사이트처럼 굵은 둥근 점 + 별점별로 불 들어온 지도 + 시·도 경계선 (2026-12-17 JONN 요청).
//            숫자는 안 쓴다. 그림 파일은 scripts/make-og.cjs 로 만든 그날의 방문 기록 "사진"이다.
// 공개 화면의 "공유하기" 버튼(src/ShareButton.jsx)과 관리자 화면(src/SharePanel.jsx)이 같이 쓴다.
// ─────────────────────────────────────────────────────────────

export const SITE_URL = 'jt-map.com'
const CREDIT = '지도 데이터: 통계청 SGIS, vuski/admdongkor (CC BY 4.0)'
const FONT = 'Galmuri11'
// 글자 색: 여행 = 살짝 초록빛 흰색, 짬뽕 = 살짝 붉은빛 흰색 (화면 App.css·App.jsx의 --text와 같다)
const INK = {
  travel: { text: '#E4EBD8', muted: 'rgba(228, 235, 216, 0.55)', faint: 'rgba(228, 235, 216, 0.32)' },
  jj: { text: '#ECE6E8', muted: 'rgba(236, 230, 232, 0.55)', faint: 'rgba(236, 230, 232, 0.32)' },
}
let TEXT = INK.travel.text
let MUTED = INK.travel.muted
let FAINT = INK.travel.faint
const PANEL = 'rgba(5, 6, 5, 0.9)' // 떠 있는 카드 바탕 (화면 --panel 보다 조금 진하게: 그림에선 뒤 점이 덜 비치게)
const HP_CELLS = 32 // 진행 바 칸 수 (화면 Hud.jsx와 같게)
const HP_BOWLS = 20 // 짬뽕 모드 진행 바 그릇 수 (화면 Hud.jsx와 같게)
const BAR_ROWS = 5 // 범례 막대의 가장 높은 칸 수 (화면 Hud.jsx 의 BAR_ROWS 와 같게)
const accent = () => colorOf(levelMax()) // 가장 밝은 강조색 (여행 = 형광 라임, 짬뽕 = 고추기름 레드)

export const SHARE_FORMATS = {
  feed: { label: '피드 4:5', w: 1080, h: 1350 },
  story: { label: '스토리 9:16', w: 1080, h: 1920 },
  og: { label: '링크 미리보기', w: 1200, h: 630 },
}

// 판형마다 자리를 정한다.
//  map: 지도 자리(rect)·점 간격(cell)·울릉도 상자(inset)·서울 상자 자리(seoul)
//  card: 왼쪽 위 정보 카드 / legend: 범례 카드 / rider: JONN 그림 폭·자리 / foot: 맨 아래 주소 줄
// 점은 화면보다 굵게 (인스타에서 그림이 폭 400px 남짓으로 줄어도 동글동글 보이게)
const LAYOUTS = {
  feed: {
    map: {
      rect: { x: 130, y: 36, w: 930, h: 1210 },
      cell: 14,
      insetSize: [168, 104],
      seoul: { min: 220, max: 330, area: [40, 470, 420, 820] },
    },
    card: { x: 48, y: 48, w: 380, s: 1 },
    legend: { x: 48, w: 344, bottom: 1228 },
    rider: { w: 340 },
    foot: { y: 1290 },
  },
  // 스토리: 피드와 같은 배치를 세로로 늘린 것 (2026-12-17 JONN: 피드 그림이 예뻐서 스토리도 같게)
  story: {
    map: {
      rect: { x: 116, y: 300, w: 950, h: 1460 },
      cell: 15,
      insetSize: [176, 110],
      seoul: { min: 240, max: 360, area: [40, 600, 440, 1300] },
    },
    card: { x: 56, y: 96, w: 410, s: 1.08 },
    legend: { x: 56, w: 370, bottom: 1800 },
    rider: { w: 370 },
    foot: { y: 1866 },
  },
  // 링크 미리보기: 카톡 카드에서 그림이 절반 이하로 줄어들어도 점이 동글동글 보이게 점 간격을 크게
  og: {
    map: { rect: { x: 600, y: 22, w: 560, h: 586 }, cell: 11, insetSize: [120, 76] },
  },
}

let cachedFeatures = null
async function loadFeatures() {
  if (!cachedFeatures) {
    const res = await fetch('/korea-sigun.json')
    if (!res.ok) throw new Error(`지도 파일을 못 불러왔어요 (HTTP ${res.status})`)
    cachedFeatures = (await res.json()).features.map(rewind)
  }
  return cachedFeatures
}

// 서울 25개 구 모양 (서울 상자·서울 카드, 여행·짬뽕 모두). 못 받으면 구 없이 그린다.
async function loadGu() {
  try {
    return (await loadSeoulGu()).features.map((f) => ({ ...rewind(f), properties: { ...f.properties, gu: true } }))
  } catch {
    return []
  }
}

// 캔버스에 글자를 쓴다. 갈무리 폰트가 아직 안 받아졌으면 기다린다.
async function loadFonts() {
  await Promise.all([document.fonts.load(`400 22px ${FONT}`), document.fonts.load(`700 22px ${FONT}`)])
}

function write(ctx, str, x, y, { size, bold = false, color = TEXT, align = 'left', glow = 0 }) {
  ctx.font = `${bold ? 700 : 400} ${size}px ${FONT}, sans-serif`
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  if (glow) {
    ctx.shadowColor = color
    ctx.shadowBlur = glow
  }
  ctx.fillText(str, x, y)
  ctx.shadowBlur = 0
  return ctx.measureText(str).width
}

// "JT·MAP" 로고: 가운데 점만 강조색
function logo(ctx, x, y, size) {
  let cx = x
  cx += write(ctx, 'JT', cx, y, { size, bold: true })
  cx += write(ctx, '·', cx, y, { size, bold: true, color: accent() })
  return cx + write(ctx, 'MAP', cx, y, { size, bold: true }) - x
}

// 울릉도·독도 이름표 (화면에서는 HTML 글자로 붙이던 것)
function insetLabels(ctx, grid, size) {
  const { inset, dokdo } = grid
  write(ctx, '울릉도', inset.x + 8, inset.y + size + 6, { size, color: MUTED })
  write(ctx, '독도', dokdo[0], dokdo[1] + size + 6, { size, color: MUTED, align: 'center' })
}

function today() {
  const d = new Date()
  const two = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`
}

// ── 사이트 부품 ───────────────────────────────────────────────

// 떠 있는 카드 (화면의 .hud-top · .hud-legend · .sheet-card).
// top: 윗변 강조 줄 색 (도시 카드 = 화면 시트처럼 형광 줄) / meander: 짬뽕 모드 번개무늬 띠
// 돌려주는 값: 띠 두께 (내용을 그만큼 아래에서 시작)
function panel(ctx, { x, y, w, h }, { top = null, meander = false, px = 4 } = {}) {
  ctx.fillStyle = PANEL
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = noneColor()
  ctx.lineWidth = 2
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2)
  if (meander) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, w, MEANDER.length * px)
    ctx.clip()
    meanderBand(ctx, x, y, w, px)
    ctx.restore()
    return MEANDER.length * px
  }
  if (top) {
    ctx.fillStyle = top
    ctx.fillRect(x, y, w, 4)
  }
  return 0
}

// 짬뽕 모드: 중국집 그릇의 빨간 번개무늬 띠 (화면 카드 윗변과 같은 무늬)
function meanderBand(ctx, x0, y0, w, px) {
  ctx.fillStyle = JJ_PALETTE.shades[4]
  const tile = MEANDER[0].length
  for (let tx = 0; tx * tile * px < w; tx++)
    MEANDER.forEach((row, r) =>
      [...row].forEach((c, k) => c === '#' && ctx.fillRect(x0 + (tx * tile + k) * px, y0 + r * px, px, px)),
    )
}

// 모드 스위치 모양 꼬리표 (화면 로고 옆 [● 여행 | 🍜 짬뽕] 중 켜진 쪽만). 오른쪽 끝 x에 맞춘다
function modeChip(ctx, right, baseline, jj, s) {
  const size = Math.round(20 * s)
  const label = jj ? '짬뽕' : '여행'
  ctx.font = `700 ${size}px ${FONT}, sans-serif`
  const iconW = jj ? 7 * 3 + 8 : 12 + 8
  const w = iconW + ctx.measureText(label).width + 28
  const h = Math.round(size * 1.7)
  const x = right - w
  const y = baseline - size - Math.round(size * 0.35)
  const hi = accent()
  ctx.fillStyle = hi
  ctx.shadowColor = hi
  ctx.shadowBlur = 10
  ctx.fillRect(x, y, w, h)
  ctx.shadowBlur = 0
  ctx.fillStyle = BOARD.bg
  if (jj) {
    // 작은 도트 그릇
    MINI_BOWL.forEach((row, r) =>
      [...row].forEach((c, k) => c === '#' && ctx.fillRect(x + 14 + k * 3, y + h / 2 - 7 + r * 3, 3, 3)),
    )
  } else {
    ctx.beginPath()
    ctx.arc(x + 14 + 6, y + h / 2, 6, 0, Math.PI * 2)
    ctx.fill()
  }
  write(ctx, label, x + 14 + iconW, y + h / 2 + size * 0.36, { size, bold: true, color: BOARD.bg })
}

// 게임 체력바처럼 칸으로 나눈 진행 바 (Hud.jsx와 같은 규칙)
function hpBar(ctx, x, y, width, height, cells) {
  const gap = 3
  const cw = (width - gap * (cells.length - 1)) / cells.length
  cells.forEach((stars, j) => {
    ctx.fillStyle = colorOf(stars)
    ctx.fillRect(Math.round(x + j * (cw + gap)), y, Math.round(cw), height)
  })
}

// 짬뽕 모드 진행 바: 칸 하나 = 작은 도트 그릇 (화면의 MiniBowl과 같은 그림)
function bowlBar(ctx, x, y, width, cells) {
  const cols = MINI_BOWL[0].length
  const n = cells.length
  // 그릇 한 점의 크기: 또렷하게 정수 px, 너무 작거나 크지 않게 2~4px
  const px = Math.min(4, Math.max(2, Math.floor((width - 4 * (n - 1)) / n / cols)))
  const gap = (width - px * cols * n) / (n - 1) // 남는 폭은 그릇 사이에 고르게
  cells.forEach((stars, j) => {
    ctx.fillStyle = colorOf(stars)
    const bx = Math.round(x + j * (px * cols + gap))
    MINI_BOWL.forEach((row, r) => [...row].forEach((c, k) => c === '#' && ctx.fillRect(bx + k * px, y + r * px, px, px)))
  })
}

// JONN 캐릭터 한 장면을 (x, y)에 그린다. 화면 애니메이션(Rider.jsx)의 한 장면을 그대로 찍는다.
// variant: 'bike' 슈퍼커브 / 'soup' 짬뽕 국물 속. cell = 점 한 칸 크기(px)
function character(ctx, x, y, cell, variant, frame = 2) {
  const pic = document.createElement('canvas')
  pic.width = SCENE_W * cell
  pic.height = SCENE_H * cell
  // 2번째 장면: 바퀴살·김이 가장 보기 좋게 잡힌 순간
  drawRiderFrame(pic.getContext('2d'), frame, cell, 'round', variant)
  // 뒤에 깔린 바다 점이 그림 사이로 비치지 않게, 그림 모양대로 바탕색 테두리를 먼저 깐다 (스티커 여백처럼)
  const halo = document.createElement('canvas')
  halo.width = pic.width
  halo.height = pic.height
  const hctx = halo.getContext('2d')
  hctx.drawImage(pic, 0, 0)
  hctx.globalCompositeOperation = 'source-in'
  hctx.fillStyle = BOARD.bg
  hctx.fillRect(0, 0, halo.width, halo.height)
  const px = Math.round(x)
  const py = Math.round(y)
  for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]])
    ctx.drawImage(halo, px + dx * cell * 1.5, py + dy * cell * 1.5)
  ctx.drawImage(pic, px, py)
}

// 캐릭터 크기: 폭 w 안에 들어가는 가장 큰 점 크기
const characterCell = (w) => Math.max(2, Math.floor(w / SCENE_W))

// 범례용 동그란 점 (5점이면 빛번짐)
function dot(ctx, x, y, r, stars) {
  const color = colorOf(stars)
  ctx.fillStyle = color
  if (glows(stars)) {
    ctx.shadowColor = color
    ctx.shadowBlur = r * 1.8
  }
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0
}

// 짬뽕 모드: 바다 = 국물 물결 + 떠다니는 건더기 + 그릇 3개 지역 위 김 (화면 soupFx.js 와 같은 그림)
// avoid: 건더기가 피할 상자들 (카드·범례·캐릭터). 돌려주는 값: 장면 번호 f를 받아 그리는 함수
function soupFor(grid, features, starMap, avoid) {
  const hot = features.flatMap((f, i) => (starsOf(starMap, f.properties.id) >= STEAM_FROM ? [i] : []))
  return soupPainter(grid, { hot, avoid })
}

// ── 인스타용(feed / story): 사이트 첫 화면 그대로 ───────────────
// 한 장면을 세 겹으로 나눠 그린다 (스토리 영상이 같은 부품으로 한 장면씩 다시 그리려고):
//   statsScene = 자리 재기와 지도 격자 / paintMap = 점 지도 / drawHud = 카드·범례·JONN·이름표·주소

// 이름표를 다는 지역: 여행 = 별 5개, 짬뽕 = 지금 기록 중 가장 높은 그릇 단계 (전국 지도 지역만, 서울 구 빼고)
function topRegions(features, starMap, jj) {
  const national = features.filter((f) => !f.properties.gu)
  const values = national.map((f) => starsOf(starMap, f.properties.id))
  const top = jj ? Math.max(0, ...values) : levelMax()
  if (!top) return []
  const names = makeRegions(national)
  return national.flatMap((f, i) => (values[i] === top ? [{ id: f.properties.id, label: names[i].label, stars: top }] : []))
}

// shopList: 짬뽕집 목록. 짬뽕 그림·영상의 이름표 = 대표 메뉴별 최고 그릇 집 (없으면 최고 그릇 지역)
function statsScene(format, starMap, features, { jj = false, shops = 0, gu = [], shopList = [] } = {}) {
  const L = LAYOUTS[format]
  const { w, h } = SHARE_FORMATS[format]
  const ids = features.map((f) => f.properties.id)
  const C = L.card
  const s = C.s
  const band = jj ? MEANDER.length * 4 : 0
  const big = Math.round(132 * s)
  const card = { x: C.x, y: C.y, w: C.w, h: Math.round(band + 404 * s) }
  const LG = L.legend
  const legendH = jj ? 250 : 236
  const legend = { x: LG.x, y: LG.bottom - legendH, w: LG.w, h: legendH }
  const variant = jj ? 'soup' : 'bike'
  const cell = characterCell(L.rider.w)
  const rw = SCENE_W * cell
  const rh = SCENE_H * cell
  // JONN은 범례 카드 위에 올라탄다 (도로 점선이 카드 윗변에 닿게)
  const rider = { x: legend.x + (legend.w - rw) / 2, y: legend.y - rh + cell * (jj ? 4 : 1), w: rw, h: rh, cell, variant }

  const all = gu.length ? [...features, ...gu] : features
  const grid = buildGrid(all, w, h, { mobile: false, ...L.map })
  const S = { format, L, w, h, ids, jj, shops, s, band, big, card, legend, rider, all, grid, starMap }
  const picks = jj ? menuPicks(shopList) : []
  S.labels = picks.length ? placeLabels(S, picks).sort((a, b) => a.order - b.order) : placeLabels(S, topRegions(features, starMap, jj))
  return S
}

// 점 지도 (starsFor를 주면 그 규칙으로 색을 고른다: 영상에서 불 꺼진 지도를 그릴 때)
function paintMap(ctx, S, { starsFor, soupFrame = 0 } = {}) {
  const { grid, all, starMap } = S
  // 여행 모드 서울 상자: 구마다 다른 색 + 밝은 구 경계 (화면과 같게. 영상의 불 꺼진 지도(starsFor)에선 끈다)
  const travelGu = !S.jj
  paintDots(ctx, grid, all, starMap, grid.cell * 1.3, starsFor, 0, travelGu && !starsFor ? GU_COLORS : null)
  if (S.jj && soupFrame !== null) soupFor(grid, all, starMap, [S.card, S.legend, S.rider])(ctx, soupFrame)
  const line = Math.max(1, Math.round(grid.cell / 7))
  strokeBorders(ctx, grid, line, travelGu ? { color: GU_LINE_TRAVEL.color, width: line * 1.5 } : null)
  insetLabels(ctx, grid, 18)
  if (grid.seoul) {
    // 서울 상자 이름표 (화면과 같게: "서울  구별 최고 그릇" / 여행 "서울  25개 구")
    const b = grid.seoul
    const bw = write(ctx, '서울', b.x + 10, b.y + 26, { size: 20, bold: true })
    write(ctx, SEOUL_BOX_SUB[S.jj ? 'jj' : 'travel'], b.x + 22 + bw, b.y + 26, { size: 16, color: MUTED })
  }
}

// 카드·범례·JONN·이름표·주소.
// anim: 영상 한 장면의 상태 { lit: 불 켜진 지역 id 모음(없으면 전부), pops: 이름표마다 튀어나온 정도(0~1), riderFrame }
function drawHud(ctx, S, anim = {}) {
  const { jj, shops, s, band, big, card, legend, rider, ids, L, w } = S
  const map = anim.lit ? new Map([...S.starMap].filter(([id]) => anim.lit.has(id))) : S.starMap
  const { total, visited, none, percent, byStars } = summarize(map, ids)
  const shopCount = anim.lit ? Math.round(shops * (visited / Math.max(1, summarize(S.starMap, ids).visited))) : shops
  const hi = accent()

  // 이름표 (카드보다 먼저: 카드가 늘 위에)
  // anim.pops: 이름표마다 0~1 (0 = 아직 안 나옴, 1 = 다 나옴). 없으면 모두 다 나온 그림
  // 꼬리를 먼저 다 그리고 네모를 위에 (다른 이름표의 꼬리가 글자를 가로지르지 않게)
  for (const part of ['tail', 'box'])
    S.labels.forEach((lb, i) => {
      const pop = anim.pops ? anim.pops[i] : 1
      if (pop > 0) drawLabel(ctx, lb, pop, part)
    })

  // 정보 카드: 로고·모드·부제 / 큰 숫자 / 여정 / 진행 바
  const pad = Math.round(34 * s)
  panel(ctx, card, { meander: jj })
  const x = card.x + pad
  const right = card.x + card.w - pad
  let y = card.y + band + pad + Math.round(40 * s)
  logo(ctx, x, y, Math.round(44 * s))
  modeChip(ctx, right, y, jj, s)
  y += Math.round(40 * s)
  write(ctx, jj ? JJ_SUBTITLE : TRAVEL_SUBTITLE, x, y, { size: Math.round(22 * s), color: MUTED })
  y += Math.round(30 * s) + big
  const bw = write(ctx, String(visited), x - 4, y, { size: big, bold: true })
  write(ctx, ` / ${total}`, x + bw, y, { size: Math.round(big / 3), color: MUTED })
  // "여정 24%" / 짬뽕: "짬뽕집 14곳 · 4%"
  y += Math.round(52 * s)
  const size = Math.round(28 * s)
  if (jj) {
    let cx = x
    cx += write(ctx, '짬뽕집 ', cx, y, { size })
    cx += write(ctx, String(shopCount), cx, y, { size, bold: true, color: hi })
    write(ctx, `곳 · ${percent}%`, cx, y, { size })
  } else {
    const pw = write(ctx, `${VISIT_RATE_LABEL} `, x, y, { size })
    write(ctx, `${percent}%`, x + pw, y, { size, bold: true, color: hi, glow: 12 })
  }
  y += Math.round(26 * s)
  if (jj) bowlBar(ctx, x, y, right - x, hpCells(map, ids, HP_BOWLS))
  else hpBar(ctx, x, y, right - x, Math.round(18 * s), hpCells(map, ids, HP_CELLS))

  // JONN: 범례 카드에 올라탄다 (카드보다 먼저 그려서 도로 점선이 카드 테두리 밑으로)
  character(ctx, rider.x, rider.y, rider.cell, rider.variant, anim.riderFrame ?? 2)

  // 범례 카드: "별점별 지역 수" — 단계마다 지역 수만큼 쌓인 작은 점 막대 + 맨 아래 색 점 (화면과 같다.
  //    2026-12-15: 숫자로 쓰면 방문자가 점수로 읽어서 화면은 막대로 바꿨다)
  panel(ctx, legend)
  const lx = legend.x + 26
  const lr = legend.x + legend.w - 26
  let ly = legend.y + 40
  write(ctx, jj ? '그릇별 지역 수' : '별점별 지역 수', lx, ly, { size: 19, color: MUTED })
  const steps = levels()
  // 막대 높이 기준은 늘 최종 기록 (영상에서 막대가 자라 올라가게)
  const finalBy = summarize(S.starMap, ids).byStars
  const max = Math.max(0, ...steps.map((v) => finalBy[v]))
  const barDot = 8
  const barGap = 3
  const barBase = ly + 22 + BAR_ROWS * barDot + (BAR_ROWS - 1) * barGap // 막대 맨 아래
  const rows = (n) => (n && max ? Math.max(1, Math.round((n / max) * BAR_ROWS)) : 0)
  const column = (cx, v) => {
    ctx.fillStyle = colorOf(v)
    for (let k = 0; k < rows(byStars[v]); k++) {
      ctx.beginPath()
      ctx.arc(cx, barBase - barDot / 2 - k * (barDot + barGap), barDot / 2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (jj) {
    // 짬뽕: 칸마다 막대 + 그릇 3칸 중 n칸 + 단계 이름
    const colW = (lr - lx) / steps.length
    steps.forEach((v, i) => {
      const cx = lx + colW * (i + 0.5)
      column(cx, v)
      const bw2 = BOWL_MAX * 7 * 3 + (BOWL_MAX - 1) * 8
      bowlRow(ctx, cx - bw2 / 2, barBase + 12, 3, v)
      write(ctx, bowlName(v), cx, barBase + 54, { size: 17, color: finalBy[v] ? TEXT : FAINT, align: 'center' })
    })
    ly = barBase + 84
  } else {
    // 여행: 0.5 ●●●●●●●●●● 5
    const ew = write(ctx, '0.5', lx, barBase + 24, { size: 17, color: MUTED })
    write(ctx, '5', lr, barBase + 24, { size: 17, color: MUTED, align: 'right' })
    const c0 = lx + ew + 14
    const colW = (lr - 24 - c0) / steps.length
    steps.forEach((v, i) => {
      const cx = c0 + colW * (i + 0.5)
      column(cx, v)
      dot(ctx, cx, barBase + 18, 8, v)
    })
    ly = barBase + 50
  }
  // 점선 + 안 가봄 N곳
  dashed(ctx, lx, lr, ly)
  ly += 42
  ctx.fillStyle = colorOf(0)
  ctx.beginPath()
  ctx.arc(lx + 9, ly - 8, 9, 0, Math.PI * 2)
  ctx.fill()
  write(ctx, jj ? '안 먹어봄' : '안 가봄', lx + 30, ly, { size: 22 })
  write(ctx, `${none}곳`, lr, ly, { size: 22, color: MUTED, align: 'right' })

  // 맨 아래: 주소, 날짜, 출처
  const fy = L.foot.y
  write(ctx, SITE_URL, card.x, fy, { size: 28, bold: true, color: hi, glow: 10 })
  write(ctx, `${today()} 기준`, w - card.x, fy, { size: 22, color: MUTED, align: 'right' })
  write(ctx, CREDIT, card.x, fy + 34, { size: 15, color: FAINT })
}

function dashed(ctx, x0, x1, y) {
  ctx.strokeStyle = noneColor()
  ctx.lineWidth = 2
  ctx.setLineDash([6, 6])
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(x1, y)
  ctx.stroke()
  ctx.setLineDash([])
}

// ── 이름표: 별 5개 지역에 "부산 ★5" (짬뽕: "강릉 찐맛집") ─────────────
// 화면 툴팁과 같은 모양: 흰 테두리 + 강조색 그림자(오른쪽 아래로 4px) + 지역까지 이어지는 도트 꼬리.
const LABEL = { size: 22, padX: 12, h: 40, shadow: 5 }

function labelSize(ctx, lb, jj) {
  if (lb.menu) return menuLabelLayout(ctx, lb).w
  ctx.font = `700 ${LABEL.size}px ${FONT}, sans-serif`
  const text = ctx.measureText(lb.label).width
  const tail = jj ? (ctx.font = `400 ${LABEL.size - 4}px ${FONT}, sans-serif`, ctx.measureText(bowlName(lb.stars)).width + 8) : 18 + 6 + 14
  return Math.round(LABEL.padX * 2 + text + 10 + tail)
}

// 지역마다 이름표 자리를 고른다: 지역 둘레 여러 후보 중 그림 밖·카드·다른 이름표와 안 겹치고,
// 땅(특히 불 켜진 점)을 가장 적게 가리는 곳. 바다 쪽으로 나가는 게 보통이다.
function placeLabels(S, list) {
  const { grid, w, h, jj } = S
  const ctx = document.createElement('canvas').getContext('2d')
  const blocks = [S.card, S.legend, S.rider, grid.inset, grid.seoul].filter(Boolean).map((b) => ({ ...b }))
  blocks.push({ x: 0, y: S.L.foot.y - 40, w, h: h }) // 맨 아래 주소 줄
  const hit = (a, b, m = 8) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y
  const { cell, cols, rows, owner } = grid
  const ids = S.all.map((f) => f.properties.id)
  const cover = (b) => {
    let n = 0
    const c0 = Math.max(0, Math.floor(b.x / cell))
    const c1 = Math.min(cols - 1, Math.floor((b.x + b.w) / cell))
    const r0 = Math.max(0, Math.floor(b.y / cell))
    const r1 = Math.min(rows - 1, Math.floor((b.y + b.h) / cell))
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const i = owner[r * cols + c]
        if (i >= 0) n += starsOf(S.starMap, ids[i]) ? 4 : 1
      }
    return n
  }
  const placed = []
  // 위(북)에서부터 차례로
  const items = list
    .map((lb) => {
      const i = ids.indexOf(lb.id)
      return { ...lb, index: i, anchor: grid.centroids[i] }
    })
    .filter((lb) => lb.index >= 0 && lb.anchor)
    .sort((a, b) => a.anchor[1] - b.anchor[1])
  // 짬뽕 메뉴 이름표 중 서울 구 가게들: 서울 상자 바로 옆에 한 줄로 가지런히 쌓는다
  // (흩어 놓으면 꼬리가 땅을 가로질러 거미줄처럼 보여서). 위 구부터 차례로, 오른쪽이 모자라면 왼쪽.
  const box = grid.seoul
  const inBox = (lb) => box && lb.menu && lb.anchor[0] >= box.x && lb.anchor[0] <= box.x + box.w && lb.anchor[1] >= box.y && lb.anchor[1] <= box.y + box.h
  const stack = items.filter(inBox)
  if (stack.length) {
    const gap = 12
    const sizes = stack.map((lb) => labelSize(ctx, lb, jj))
    const widest = Math.max(...sizes)
    const right = box.x + box.w + 18
    const x0 = right + widest + LABEL.shadow <= w - 16 ? right : box.x - 18 - widest - LABEL.shadow
    const total = stack.length * LABEL.h + (stack.length - 1) * gap
    let y = Math.round(Math.max(16, Math.min(h - 16 - total, box.y + box.h / 2 - total / 2)))
    stack.forEach((lb, k) => {
      const bw = sizes[k]
      const bx = x0 >= box.x ? x0 : x0 + widest - bw // 왼쪽에 쌓을 땐 상자 쪽(오른쪽)으로 줄 맞춤
      placed.push({ ...lb, box: { x: Math.round(bx), y, w: bw, h: LABEL.h }, jj })
      y += LABEL.h + gap
    })
  }
  for (const lb of items) {
    if (stack.includes(lb)) continue
    const bw = labelSize(ctx, lb, jj)
    const bh = LABEL.h
    const [ax, ay] = lb.anchor
    let best = null
    // 멀리까지 찾는 건 짬뽕 영상의 서울 구 가게들: 서울 상자 한가운데에서 상자 밖까지 나가야 해서
    for (const dist of lb.menu ? [3, 5, 7, 10, 14, 18, 23, 28] : [3, 5, 7, 10]) {
      const d = dist * cell
      for (let k = 0; k < 16; k++) {
        const t = (k / 16) * Math.PI * 2
        const cx = ax + Math.cos(t) * (d + bw / 2)
        const cy = ay + Math.sin(t) * (d + bh / 2)
        const b = { x: Math.round(cx - bw / 2), y: Math.round(cy - bh / 2), w: bw, h: bh }
        if (b.x < 16 || b.y < 16 || b.x + b.w + LABEL.shadow > w - 16 || b.y + b.h + LABEL.shadow > h - 16) continue
        if (blocks.some((o) => hit(b, o)) || placed.some((o) => hit(b, o.box, 6))) continue
        const score = cover(b) + dist * 2
        if (!best || score < best.score) best = { box: b, score }
      }
    }
    if (best) placed.push({ ...lb, box: best.box, jj })
  }
  return placed
}

// 이름표 하나 그리기. pop: 0~1 (영상에서 톡 튀어나오는 크기) / part: 'tail' 꼬리만 | 'box' 네모만 | 'all'
function drawLabel(ctx, lb, pop = 1, part = 'all') {
  const { box, anchor } = lb
  const hi = lb.menu ? menuColor(lb.menu) : accent()
  // 도트 꼬리: 지역 가운데 → 이름표 가장자리까지 작은 점
  const ex = Math.max(box.x, Math.min(anchor[0], box.x + box.w))
  const ey = Math.max(box.y, Math.min(anchor[1], box.y + box.h))
  const n = Math.max(2, Math.floor(Math.hypot(ex - anchor[0], ey - anchor[1]) / 9))
  ctx.fillStyle = TEXT
  for (let k = 1; k < n && part !== 'box'; k++) {
    if (k / n > pop) break
    ctx.beginPath()
    ctx.arc(anchor[0] + ((ex - anchor[0]) * k) / n, anchor[1] + ((ey - anchor[1]) * k) / n, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  if (pop <= 0.15 || part === 'tail') return
  ctx.save()
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  const k = pop < 1 ? 0.6 + 0.4 * Math.min(1, pop) + Math.sin(pop * Math.PI) * (lb.menu ? 0.22 : 0.12) : 1
  ctx.translate(cx, cy)
  ctx.scale(k, k)
  ctx.translate(-cx, -cy)
  // 그림자(강조색 네모) → 바탕 → 흰 테두리
  ctx.fillStyle = hi
  ctx.fillRect(box.x + LABEL.shadow, box.y + LABEL.shadow, box.w, box.h)
  ctx.fillStyle = BOARD.bg
  ctx.fillRect(box.x, box.y, box.w, box.h)
  ctx.strokeStyle = TEXT
  ctx.lineWidth = 2
  ctx.strokeRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2)
  const base = box.y + box.h / 2 + LABEL.size * 0.38
  let x = box.x + LABEL.padX
  if (lb.menu) {
    drawMenuLabel(ctx, lb, x, base)
    ctx.restore()
    return
  }
  x += write(ctx, lb.label, x, base, { size: LABEL.size, bold: true }) + 10
  if (lb.jj) {
    write(ctx, bowlName(lb.stars), x, base, { size: LABEL.size - 4, bold: true, color: hi })
  } else {
    pixelStar(ctx, x, box.y + box.h / 2 - 9, 18, 1, hi, hi)
    write(ctx, starText(lb.stars).replace('.0', ''), x + 24, base, { size: LABEL.size - 2, bold: true, color: hi })
  }
  ctx.restore()
}

// ── 짬뽕 영상 이름표: 대표 메뉴마다 그릇이 가장 많은 집 (2026-12-18 JONN 요청) ─────────
// 여행 영상이 별 5개 지역을 톡톡 띄우듯, 짬뽕 영상은 "해물짬뽕 1등, 차돌짬뽕 1등…"을 메뉴 차례로 탁탁탁.
// 같은 메뉴에서 그릇 수가 같은 집이 여럿이면 모두 띄운다 (한 집만 고르면 다른 집이 억울해서).
// 모양: [해물짬뽕] 완차이 찐맛집 — 꼬리표·그림자 색 = 메뉴 색 (화면의 대표 메뉴 꼬리표와 같은 색)
const MENU_LABEL = { chip: 16, nameMax: 340, gap: 10 }

function menuPicks(shopList) {
  const out = []
  MENUS.forEach((menu, group) => {
    const list = shopList.filter((s) => s.menu === menu)
    const top = Math.max(0, ...list.map((s) => normalizeBowls(s.bowls)))
    if (!top) return
    for (const s of list) {
      if (normalizeBowls(s.bowls) === top) out.push({ id: String(s.region_id), label: s.name, stars: top, menu, group, order: out.length })
    }
  })
  return out
}

// 글자 폭 재기 (그리기와 자리 고르기가 같이 쓴다)
function menuLabelLayout(ctx, lb) {
  ctx.font = `700 ${MENU_LABEL.chip}px ${FONT}, sans-serif`
  const chip = Math.round(ctx.measureText(menuLabel(lb.menu)).width + 14)
  ctx.font = `700 ${LABEL.size}px ${FONT}, sans-serif`
  const name = fitText(ctx, lb.label, MENU_LABEL.nameMax)
  const nameW = ctx.measureText(name).width
  ctx.font = `700 ${LABEL.size - 4}px ${FONT}, sans-serif`
  const rank = ctx.measureText(bowlName(lb.stars)).width
  const w = Math.round(LABEL.padX * 2 + chip + MENU_LABEL.gap + nameW + MENU_LABEL.gap + rank)
  return { chip, name, nameW, w }
}

function drawMenuLabel(ctx, lb, x, base) {
  const { chip, name, nameW } = menuLabelLayout(ctx, lb)
  const color = menuColor(lb.menu)
  // 메뉴 꼬리표: 메뉴 색 네모 + 어두운 글자
  const ch = 24
  ctx.fillStyle = color
  ctx.fillRect(x, lb.box.y + (lb.box.h - ch) / 2, chip, ch)
  write(ctx, menuLabel(lb.menu), x + chip / 2, base - 2, { size: MENU_LABEL.chip, bold: true, color: BOARD.bg, align: 'center' })
  x += chip + MENU_LABEL.gap
  write(ctx, name, x, base, { size: LABEL.size, bold: true })
  x += nameW + MENU_LABEL.gap
  write(ctx, bowlName(lb.stars), x, base, { size: LABEL.size - 4, bold: true, color: accent() })
}

function drawStats(ctx, format, starMap, features, opts) {
  const S = statsScene(format, starMap, features, opts)
  paintMap(ctx, S)
  drawHud(ctx, S)
}

// 링크 미리보기(og): 왼쪽 글자, 오른쪽 불 들어온 도트 지도
function drawBrand(ctx, total) {
  const x = 72
  logo(ctx, x, 212, 88)
  write(ctx, 'JONN이 다녀온 대한민국', x, 282, { size: 33 })
  write(ctx, `시·군 ${total}곳, 가본 곳과 안 가본 곳을`, x, 352, { size: 22, color: MUTED })
  write(ctx, '도트 지도로 한눈에', x, 386, { size: 22, color: MUTED })
  write(ctx, SITE_URL, x, 540, { size: 26, bold: true, color: accent() })
}

// 그림 한 장을 만들어 캔버스로 돌려준다.
// starMap: 지역 id → 별점 (짬뽕 모드면 지역 id → 최고 그릇 수). 도시 카드에서는 이웃 지역 색에 쓴다 (없으면 이웃은 '안 가봄' 색)
// mode: 'travel' 여행 | 'jj' 짬뽕 모드 (빨간 색 묶음 + 짬뽕 문구 + 국물 속 JONN) / shops: 기록한 짬뽕집 수
// city: 도시 카드로 그릴 때 { region, stars, places, shops } (도시 정보 시트의 공유하기, src/CityShare.jsx)
export async function renderShareImage(format, starMap = new Map(), { mode = 'travel', shops = 0, shopList = [], city = null } = {}) {
  const jj = mode === 'jj' && format !== 'og'
  const [features, , gu] = await Promise.all([loadFeatures(), loadFonts(), loadGu()])
  // 화면이 지금 어느 모드든 상관없이 이 그림의 색 묶음으로 잠깐 바꿔 끼우고, 다 그리면 되돌린다
  const before = getPalette()
  setPalette(jj ? JJ_PALETTE : null)
  ;({ text: TEXT, muted: MUTED, faint: FAINT } = INK[jj ? 'jj' : 'travel'])
  try {
    if (city) return drawCity(format, features, city, { jj, starMap: starMap ?? new Map(), gu })
    return draw(format, starMap ?? new Map(), features, { jj, shops, gu, shopList })
  } finally {
    setPalette(before)
  }
}

function draw(format, starMap, features, opts) {
  const { w, h } = SHARE_FORMATS[format]
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = BOARD.bg
  ctx.fillRect(0, 0, w, h)

  if (format === 'og') {
    // 대표 그림: 화면 지도와 똑같이 별점별 색 + 5점 빛번짐 + 시·도 경계선 (숫자는 안 씀)
    const grid = buildGrid(features, w, h, { mobile: false, ...LAYOUTS.og.map })
    paintDots(ctx, grid, features, starMap, grid.cell * 1.4)
    strokeBorders(ctx, grid, Math.max(1, Math.round(grid.cell / 7)))
    insetLabels(ctx, grid, 14)
    drawBrand(ctx, features.length)
  } else {
    drawStats(ctx, format, starMap, features, opts)
  }
  return canvas
}

// 만든 그림을 PNG 파일로 (파일 이름 예: jt-map-feed-20261208.png, 짬뽕 모드는 jt-map-jjamppong-feed-20261215.png)
export async function shareImageFile(format, starMap, options = {}) {
  const canvas = await renderShareImage(format, starMap, options)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  const kind = options.mode === 'jj' ? 'jjamppong-' : ''
  const city = options.city ? `${options.city.region.label.replaceAll(' ', '-')}-` : ''
  const name = `jt-map-${kind}${city}${format}-${today().replaceAll('.', '')}.png`
  return new File([blob], name, { type: 'image/png' })
}

// ─────────────────────────────────────────────────────────────
// 도시 카드: 사이트에서 도시를 누른 모습 그대로 한 장에.
//  위: 그 도시로 확대한 굵은 점 지도. 도시 점마다 흰 고리(화면에서 고른 지역 표시), 이웃 지역도 자기 별점 색.
//      오른쪽 위 작은 전국 지도에 "어디쯤인지" 표시.
//      짬뽕 서울(구) 카드는 서울 25개 구 지도 (휴대폰 서울 팝업과 같은 모습).
//  아래: 화면 시트처럼 형광 윗줄 카드에 도시 이름·별·JONN's Pick(짬뽕집) 목록. 넘치면 "외 N곳".
//  JONN은 카드 윗변에 올라타 있다.
// ─────────────────────────────────────────────────────────────
const CITY_LAYOUTS = {
  feed: { cell: 24, name: 96, starSize: 42, list: { rows: 5, step: 50 }, foot: 1286, rider: 300, locator: [150, 230] },
  story: { cell: 26, name: 120, starSize: 52, list: { rows: 8, step: 56 }, foot: 1840, rider: 340, locator: [170, 260] },
}

// 도트 별 하나 (화면의 Stars.jsx 와 같은 9×9 그림). fill: 0 · 0.5 · 1 만큼 왼쪽부터 칠한다
function pixelStar(ctx, x, y, size, fill, on, off) {
  const px = size / 9
  STAR_PIXELS.forEach((row, r) =>
    [...row].forEach((c, k) => {
      if (c !== '#') return
      ctx.fillStyle = k < fill * 9 ? on : off
      ctx.fillRect(Math.round(x + k * px), Math.round(y + r * px), Math.ceil(px), Math.ceil(px))
    }),
  )
}

// 짬뽕 그릇 3칸 중 n칸 칠하기 (화면 Stars.jsx 의 Bowls 와 같은 그림). px = 그릇 한 점 크기. 돌려주는 값: 그린 폭
function bowlRow(ctx, x, y, px, value) {
  const gap = Math.round(px * 2.5)
  const on = colorOf(value)
  const off = '#3A3033' // 빈 그릇 (화면의 --star-empty)
  for (let i = 0; i < BOWL_MAX; i++) {
    const bx = Math.round(x + i * (7 * px + gap))
    const lit = i < value
    ctx.fillStyle = lit ? on : off
    if (lit && glows(value)) {
      ctx.shadowColor = on
      ctx.shadowBlur = px * 2
    }
    MINI_BOWL.forEach((row, r) => [...row].forEach((c, k) => c === '#' && ctx.fillRect(bx + k * px, Math.round(y + r * px), px, px)))
    ctx.shadowBlur = 0
  }
  return BOWL_MAX * 7 * px + (BOWL_MAX - 1) * gap
}

// 별 5개 줄. 돌려주는 값: 그린 폭
function starRow(ctx, x, y, size, value) {
  const gap = Math.round(size * 0.2)
  const on = colorOf(value)
  const off = getPalette() ? '#3A3033' : '#2E332C' // 빈 별 (화면의 --star-empty)
  if (glows(value)) {
    ctx.shadowColor = on
    ctx.shadowBlur = size * 0.4
  }
  for (let i = 0; i < 5; i++) pixelStar(ctx, x + i * (size + gap), y, size, Math.max(0, Math.min(1, value - i)), on, off)
  ctx.shadowBlur = 0
  return 5 * size + 4 * gap
}

// 글자가 폭을 넘으면 뒤를 "…"로 자른다
function fitText(ctx, str, maxWidth) {
  if (ctx.measureText(str).width <= maxWidth) return str
  let s = str
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1)
  return `${s}…`
}

// 분류 꼬리표 [카페·간식]: 화면의 .place-tag 처럼 테두리 네모 + 분류 색 글자. 돌려주는 값: 폭
function tag(ctx, label, x, y, color, size) {
  ctx.font = `400 ${size}px ${FONT}, sans-serif`
  const w = Math.max(ctx.measureText('카페·간식').width, ctx.measureText(label).width) + size * 0.9
  const h = Math.round(size * 1.6)
  ctx.globalAlpha = 0.6
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(Math.round(x) + 1, Math.round(y - h + size * 0.42) + 1, Math.round(w) - 2, h - 2)
  ctx.globalAlpha = 1
  write(ctx, label, x + w / 2, y, { size, color, align: 'center' })
  return w
}

// 지역 점마다 흰 고리 (화면에서 고른 지역 표시와 같다, dotGrid.js 의 drawOverlay)
function rings(ctx, grid, index, width) {
  const { cell, cols, cellsOf } = grid
  const p = new Path2D()
  for (const k of cellsOf[index]) {
    const x = ((k % cols) + 0.5) * cell
    const y = (Math.floor(k / cols) + 0.5) * cell
    p.moveTo(x + cell * 0.52, y)
    p.arc(x, y, cell * 0.52, 0, Math.PI * 2)
  }
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = width
  ctx.stroke(p)
}

// 지역 점들이 차지하는 상자 (그리드 좌표, px)
function cellsBox(grid, index) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const k of grid.cellsOf[index]) {
    const x = ((k % grid.cols) + 0.5) * grid.cell
    const y = (Math.floor(k / grid.cols) + 0.5) * grid.cell
    ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
  }
  if (x0 === Infinity) [x0, y0, x1, y1] = [...grid.centroids[index], ...grid.centroids[index]]
  return { x0, y0, x1, y1 }
}

// 확대 지도: 도시를 창(win) 가운데에 크게. 돌려주는 값: 그 창 그림(캔버스)
function zoomedMap(features, win, index, starMap, lit, litStars, cellTarget, jj) {
  const layout = { mobile: false, rect: { x: 0, y: 0, w: win.w, h: win.h }, insetSize: [1, 1], inset: { x: -50, y: -50 } }
  // 1) 한 번 전국을 그려 보고 도시 자리·크기를 잰다
  const probe = buildGrid(features, win.w, win.h, { ...layout, cell: 6 })
  const b = cellsBox(probe, index)
  const size = Math.max(b.x1 - b.x0, (b.y1 - b.y0) * (win.w / win.cy / 2), probe.cell * 4)
  // 도시가 창 폭의 약 30%가 되게 (작은 도시도 너무 크게 키우지는 않는다)
  const k = Math.max(1.6, Math.min(5, (win.w * 0.3) / size))
  const cx = (b.x0 + b.x1) / 2
  const cy = (b.y0 + b.y1) / 2
  const view = { k, x: win.w / 2 - cx * k, y: win.cy - cy * k }
  const grid = buildGrid(features, win.w, win.h, { ...layout, cell: Math.max(4, Math.round(cellTarget / Math.sqrt(k))) }, view)
  return paintWindow(grid, features, index, starMap, lit, litStars, jj)
}

// 창 하나 그리기 (점·국물·경계선·고리). starsFor: 이 도시는 litStars, 나머지는 기록대로
function paintWindow(grid, features, index, starMap, lit, litStars, jj, guStyle = null, colors = null) {
  const pic = document.createElement('canvas')
  pic.width = grid.w
  pic.height = grid.h
  const ctx = pic.getContext('2d')
  const starsFor = (f) => (lit.has(f.properties.id) ? litStars(f) : starsOf(starMap, f.properties.id))
  paintDots(ctx, grid, features, starMap, grid.cell * 1.3, starsFor, 0, colors)
  if (jj) soupFor(grid, features, new Map(features.map((f) => [f.properties.id, starsFor(f)])), [])(ctx, 0)
  strokeBorders(ctx, grid, Math.max(1, Math.round(grid.cell / 9)), guStyle)
  if (index >= 0) rings(ctx, grid, index, Math.max(2, grid.cell / 9))
  return pic
}

// 작은 전국 지도: 이 도시만 빛나고 나머지는 '안 가봄' 색 (어디쯤인지)
function locatorMap(features, w, h, id, stars) {
  const grid = buildGrid(features, w, h, {
    mobile: false,
    rect: { x: 8, y: 8, w: w - 16, h: h - 16 },
    cell: 5,
    insetSize: [1, 1],
    inset: { x: -50, y: -50 },
  })
  const pic = document.createElement('canvas')
  pic.width = w
  pic.height = h
  const ctx = pic.getContext('2d')
  paintDots(ctx, grid, features, new Map(), 0, (f) => (f.properties.id === id ? stars : 0))
  strokeBorders(ctx, grid, 1)
  const i = features.findIndex((f) => f.properties.id === id)
  if (i >= 0) {
    // 점 몇 개뿐인 작은 도시도 보이게 빛번짐 + 큰 고리
    const { x0, y0, x1, y1 } = cellsBox(grid, i)
    const color = colorOf(stars)
    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = 10
    const dots = new Path2D()
    for (const k of grid.cellsOf[i]) {
      const x = ((k % grid.cols) + 0.5) * grid.cell
      const y = (Math.floor(k / grid.cols) + 0.5) * grid.cell
      dots.moveTo(x + grid.cell * 0.42, y)
      dots.arc(x, y, grid.cell * 0.42, 0, Math.PI * 2)
    }
    ctx.fill(dots)
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 2
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 + 12, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  }
  return pic
}

function drawCity(format, features, city, { jj, starMap, gu }) {
  const { w, h } = SHARE_FORMATS[format]
  const L = CITY_LAYOUTS[format]
  const { region, stars = 0, places = [], shops = [] } = city
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = BOARD.bg
  ctx.fillRect(0, 0, w, h)
  const x = 48
  const right = w - 48
  const hi = accent()
  const lit = stars || levels()[0]

  // 카드 높이 먼저 재기: 이름·별 + 목록 줄 수
  const list = jj ? shops : places
  const { rows, step } = L.list
  const shown = list.length > rows ? list.slice(0, rows - 1) : list // 넘치면 마지막 줄은 "외 N곳"
  const listLines = shown.length + (list.length > rows ? 1 : 0)
  const band = jj ? MEANDER.length * 4 : 0
  const sidoH = region.sido ? 24 : -28 // 시도 줄이 없으면(서울 구 등) 그만큼 위로
  const head = 52 + sidoH + L.name + 30 + L.starSize + 40
  const listH = list.length ? 88 + (jj ? 0 : 36) + listLines * step : 0
  const cardH = band + head + listH + (list.length ? 0 : 10)
  const cardY = L.foot - 56 - cardH
  const card = { x, y: cardY, w: right - x, h: cardH }

  // 1) 위: 확대 지도 창 (카드 밑으로 조금 들어간다)
  const win = { w, h: cardY + 120, cy: cardY / 2 + 20 }
  const seoulCard = gu.length && (region.id === SEOUL_ID || isSeoulGu(region.id))
  let pic
  if (seoulCard) {
    // 서울 25개 구 지도 (휴대폰 서울 팝업처럼): 짬뽕 = 구마다 그 구 최고 그릇 수, 여행 = 모두 서울 별점. 구 카드는 그 구에 흰 고리
    const side = Math.min(w - 120, win.h - 140)
    const rect = { x: (w - side * 1.15) / 2, y: (cardY - side) / 2 + 10, w: side * 1.15, h: side }
    const grid = buildMiniGrid(gu, w, win.h, rect, Math.round(L.cell * 0.9))
    const gi = gu.findIndex((f) => f.properties.id === region.id)
    const litSet = new Set(gi >= 0 ? [region.id] : [])
    // 여행 모드: 구마다 다른 색 + 더 밝은 구 경계 (2026-12-18 JONN)
    const guLine = jj ? { color: 'rgba(236, 230, 232, 0.45)', width: 2 } : { color: GU_LINE_TRAVEL.color, width: 3 }
    pic = paintWindow(grid, gu, gi, starMap, litSet, () => lit, jj, guLine, jj ? null : GU_COLORS)
  } else {
    const mapId = isSeoulGu(region.id) ? SEOUL_ID : region.id
    const index = features.findIndex((f) => f.properties.id === mapId)
    pic = zoomedMap(features, win, index, starMap, new Set([mapId]), () => lit, L.cell, jj)
  }
  ctx.drawImage(pic, 0, 0)
  // 창 아래쪽은 바탕색으로 서서히 (카드가 떠오르는 느낌)
  const fade = ctx.createLinearGradient(0, win.h - 220, 0, win.h)
  fade.addColorStop(0, 'rgba(5, 6, 5, 0)')
  fade.addColorStop(1, BOARD.bg)
  ctx.fillStyle = fade
  ctx.fillRect(0, win.h - 220, w, 220)

  // 2) 왼쪽 위: 로고 카드 / 오른쪽 위: 작은 전국 지도 (어디쯤인지)
  const logoCard = { x, y: 48, w: 300, h: band + 100 }
  panel(ctx, logoCard, { meander: jj })
  logo(ctx, x + 26, 48 + band + 54, 36)
  write(ctx, jj ? 'JONN의 짬뽕 기록' : PLACES_TITLE, x + 26, 48 + band + 84, { size: 18, color: MUTED })
  const [lw, lh] = L.locator
  const loc = { x: right - lw, y: 48, w: lw, h: lh }
  panel(ctx, loc)
  const mapId = isSeoulGu(region.id) ? SEOUL_ID : region.id
  ctx.drawImage(locatorMap(features, lw - 4, lh - 4, mapId, lit), loc.x + 2, loc.y + 2)

  // 3) JONN: 카드 윗변 오른쪽에 올라탄다 (카드보다 먼저: 도로 점선이 카드 테두리 밑으로)
  const variant = jj ? 'soup' : 'bike'
  const cell = characterCell(L.rider)
  character(ctx, right - SCENE_W * cell - 12, cardY - SCENE_H * cell + cell * (jj ? 4 : 1), cell, variant)

  // 4) 도시 카드 (화면 시트처럼 형광 윗줄 / 짬뽕은 번개무늬 띠)
  const cb = panel(ctx, card, { top: jj ? null : hi, meander: jj })
  const px = x + 36
  let y = cardY + cb + 52
  if (region.sido) write(ctx, region.sido, px, y, { size: 24, color: MUTED })
  let size = L.name
  ctx.font = `700 ${size}px ${FONT}, sans-serif`
  while (size > 56 && ctx.measureText(region.label).width > card.w - 72) {
    size -= 4
    ctx.font = `700 ${size}px ${FONT}, sans-serif`
  }
  y += sidoH + size
  write(ctx, region.label, px - 4, y, { size, bold: true })
  y += 30
  const starSize = L.starSize
  if (stars && jj) {
    // 짬뽕: "최고" + 그릇 3칸 중 n칸 (빈 그릇 칸이 같이 보여서 3개가 최고라는 게 보인다)
    const bw = write(ctx, '최고 ', px, y + starSize * 0.86, { size: 26, color: MUTED })
    const rw = bowlRow(ctx, px + bw + 6, y + starSize * 0.12, Math.round(starSize / 7), stars)
    write(ctx, bowlName(stars), px + bw + 6 + rw + 22, y + starSize * 0.86, { size: 40, bold: true, color: hi, glow: glows(stars) ? 16 : 0 })
  } else if (stars) {
    const sw = starRow(ctx, px, y, starSize, stars)
    // 여행 = "별 4.5" ('점'을 붙이면 지역을 평가하는 느낌이라 뺀다)
    write(ctx, `별 ${starText(stars)}`, px + sw + 22, y + starSize * 0.86, { size: 40, bold: true, color: hi, glow: glows(stars) ? 16 : 0 })
  } else {
    write(ctx, jj ? '아직 안 먹어봄' : '안 가봄', px, y + starSize * 0.8, { size: 32, color: MUTED })
  }
  y += starSize + 40

  // 5) 목록: JONN's Pick 장소 / 짬뽕집 (위에 점선 한 줄, 화면 시트와 같게)
  if (list.length) {
    ctx.strokeStyle = noneColor()
    ctx.lineWidth = 2
    ctx.setLineDash([6, 6])
    ctx.beginPath()
    ctx.moveTo(px, y)
    ctx.lineTo(right - 36, y)
    ctx.stroke()
    ctx.setLineDash([])
    y += 50
    const title = jj ? '짬뽕 기록' : PLACES_TITLE
    const tw = write(ctx, `${title} `, px, y, { size: 28, bold: true })
    write(ctx, String(list.length), px + tw, y, { size: 28, bold: true, color: hi })
    // 분류별 개수 (여행) — 화면 시트 제목 줄의 "관광지 7 · 카페 3"과 같다
    if (!jj) {
      let cx = px
      for (const [c, n] of countByCategory(list)) {
        ctx.fillStyle = CATEGORY_COLORS[c]
        ctx.beginPath()
        ctx.arc(cx + 6, y + 36 - 7, 6, 0, Math.PI * 2)
        ctx.fill()
        cx += 18
        cx += write(ctx, `${categoryLabel(c)} ${n}`, cx, y + 36, { size: 19, color: MUTED }) + 22
      }
      y += 36
    }
    y += step + 4
    const listRight = right - 36
    for (const item of shown) {
      let cx = px
      if (jj) {
        // 대표 메뉴를 안 적은 집은 흐린 [짬뽕] 꼬리표 (화면과 같게, 이름 줄이 가지런하게)
        cx += tag(ctx, item.menu ? menuLabel(item.menu) : '짬뽕', cx, y - 2, item.menu ? menuColor(item.menu) : FAINT, 18) + 16
      } else {
        cx += tag(ctx, categoryLabel(item.category), cx, y - 2, CATEGORY_COLORS[item.category] ?? MUTED, 18) + 18
      }
      const scoreW = jj ? 200 : 0
      ctx.font = `400 29px ${FONT}, sans-serif`
      write(ctx, fitText(ctx, item.name, listRight - cx - scoreW), cx, y, { size: 29 })
      if (jj) {
        const b = normalizeBowls(item.bowls)
        const bx = listRight - (BOWL_MAX * 21 + (BOWL_MAX - 1) * 8)
        bowlRow(ctx, bx, y - 16, 3, b)
        write(ctx, bowlName(b), bx - 12, y, { size: 20, color: MUTED, align: 'right' })
      }
      y += step
    }
    if (list.length > rows) write(ctx, `외 ${list.length - shown.length}곳은 jt-map.com 에서`, px, y, { size: 22, color: MUTED })
  }

  // 6) 맨 아래: 이 도시 링크 (사이트에서 이 도시 정보가 바로 열린다), 날짜, 출처
  const link = readableUrl(cityUrl(`https://${SITE_URL}`, region, jj ? 'jj' : 'travel')).replace('https://', '')
  ctx.font = `700 26px ${FONT}, sans-serif`
  write(ctx, fitText(ctx, link, right - x - 200), x, L.foot, { size: 26, bold: true, color: hi, glow: 10 })
  write(ctx, `${today()} 기준`, right, L.foot, { size: 22, color: MUTED, align: 'right' })
  write(ctx, CREDIT, x, L.foot + 34, { size: 15, color: FAINT })
  return canvas
}

// 대표 메뉴 꼬리표 색: 해물짬뽕은 CSS 변수(var(--high))라서 캔버스에선 지금 팔레트의 가장 밝은 빨강으로
const menuColor = (menu) => (MENU_COLORS[menu]?.startsWith('var(') ? accent() : (MENU_COLORS[menu] ?? MUTED))

// ─────────────────────────────────────────────────────────────
// 스토리 영상 (2026-12-17 JONN 요청): 스토리 그림이 사이트 첫 화면처럼 움직인다.
//   0.5초 쉬고 → 가본 지역이 북→남으로 하나씩 번쩍 켜지며 숫자·진행 바·범례 막대가 올라가고
//   → 별 5개(짬뽕은 최고 단계) 이름표가 톡톡 튀어나온 뒤 → 잠깐 멈춘 그림.
//   그동안 JONN은 계속 달리고(짬뽕은 국물이 출렁인다).
// 여기서는 "몇 번째 장면을 그려 줘"만 맡고, 동영상 파일로 묶는 일은 src/shareVideo.js 가 한다.
// ─────────────────────────────────────────────────────────────
export const VIDEO = { fps: 30, seconds: 7 }
const INTRO = { delay: 0.5, light: 2.4, labels: 3.3, labelGap: 0.3, pop: 0.25, flash: 0.1 }
const INTRO_FLASH = '#F4FFD6' // 막 켜진 순간 번쩍이는 색 (화면 KoreaMap.jsx 와 같다)

// 짬뽕 영상 박자: 켜질 지역이 적어서 불 켜기를 짧게 하고, 메뉴별 이름표에 시간을 더 준다.
//   이름표는 탁 · 탁 · 탁 (같은 메뉴 안 gap) — 메뉴가 바뀔 때 조금 더 쉼(menuGap). 튀어나올 때 그 지역이 번쩍 + 메뉴 색 고리가 퍼진다(burst).
const JJ_INTRO = { delay: 0.4, light: 1.4, labels: 2.1, labelGap: 0.34, menuGap: 0.3, pop: 0.22, burst: 0.6, flash: 0.1 }

// shopList: 짬뽕집 목록 (짬뽕 영상의 메뉴별 이름표). 없으면 예전처럼 최고 그릇 지역 이름표
export async function storyFrames(starMap, { mode = 'travel', shops = 0, shopList = [] } = {}) {
  const jj = mode === 'jj'
  const [features, , gu] = await Promise.all([loadFeatures(), loadFonts(), loadGu()])
  const palette = jj ? JJ_PALETTE : null
  const ink = INK[jj ? 'jj' : 'travel']
  // 색 묶음은 화면과 같이 쓰는 값이라, 장면을 그리는 동안만 잠깐 바꿔 끼운다
  const withPalette = (fn) => {
    const before = getPalette()
    setPalette(palette)
    ;({ text: TEXT, muted: MUTED, faint: FAINT } = ink)
    try {
      return fn()
    } finally {
      setPalette(before)
    }
  }
  const { w, h } = SHARE_FORMATS.story
  const layer = () => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    return c
  }
  return withPalette(() => {
    const S = statsScene('story', starMap, features, { jj, shops, gu, shopList })
    const T = S.labels.some((lb) => lb.menu) ? JJ_INTRO : { ...INTRO, menuGap: 0, burst: 0 }
    const off = layer() // 불 꺼진 지도
    const on = layer() // 다 켜진 지도
    paintMap(off.getContext('2d'), S, { starsFor: () => 0, soupFrame: null })
    paintMap(on.getContext('2d'), S, { soupFrame: null })
    const soup = jj ? soupFor(S.grid, S.all, starMap, [S.card, S.legend, S.rider]) : null
    const { grid } = S
    const { cell, cols } = grid

    // 켜지는 순서: 북 → 남 (조금씩 섞어서 차르르). 정해진 난수라 매번 같은 영상
    let seed = 7
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const order = S.all
      .map((f, index) => ({ index, id: f.properties.id, stars: starsOf(starMap, f.properties.id) }))
      .filter((o) => o.stars > 0 && grid.cellsOf[o.index].length)
      .map((o) => ({ ...o, y: grid.centroids[o.index][1] + (rand() - 0.5) * h * 0.08 }))
      .sort((a, b) => a.y - b.y)
    // 지역마다 켜지는 시각(초): 처음엔 천천히, 갈수록 빠르게 (화면 등장 애니메이션과 같은 곡선)
    order.forEach((o, j) => (o.at = T.delay + T.light * ((j + 0.5) / order.length) ** (1 / 1.4)))
    const squares = (o) => {
      const p = new Path2D()
      for (const k of grid.cellsOf[o.index]) p.rect((k % cols) * cell - cell * 0.4, Math.floor(k / cols) * cell - cell * 0.4, cell * 1.8, cell * 1.8)
      return p
    }
    const dotsOf = (o) => {
      const p = new Path2D()
      for (const k of grid.cellsOf[o.index]) {
        const x = ((k % cols) + 0.5) * cell
        const y = (Math.floor(k / cols) + 0.5) * cell
        p.moveTo(x + cell * 0.38, y)
        p.arc(x, y, cell * 0.38, 0, Math.PI * 2)
      }
      return p
    }
    order.forEach((o) => {
      o.clip = squares(o)
      o.dots = dotsOf(o)
    })
    // 이름표마다 튀어나오는 시각(초)
    let at = T.labels
    S.labels.forEach((lb, j) => {
      if (j > 0) at += T.labelGap + (lb.group !== S.labels[j - 1].group ? T.menuGap : 0)
      lb.at = at
      if (T.burst) lb.dots = dotsOf({ index: lb.index })
    })

    const frames = VIDEO.fps * VIDEO.seconds
    function draw(ctx, i) {
      const t = i / VIDEO.fps
      withPalette(() => {
        ctx.drawImage(off, 0, 0)
        const lit = order.filter((o) => o.at <= t)
        const settled = lit.filter((o) => t - o.at >= T.flash)
        if (settled.length === order.length) ctx.drawImage(on, 0, 0)
        else if (settled.length) {
          const clip = new Path2D()
          settled.forEach((o) => clip.addPath(o.clip))
          ctx.save()
          ctx.clip(clip)
          ctx.drawImage(on, 0, 0)
          ctx.restore()
        }
        // 막 켜진 지역: 한 순간 밝게 번쩍
        ctx.fillStyle = INTRO_FLASH
        ctx.shadowColor = INTRO_FLASH
        ctx.shadowBlur = cell
        lit.filter((o) => t - o.at < T.flash).forEach((o) => ctx.fill(o.dots))
        ctx.shadowBlur = 0
        if (soup) soup(ctx, Math.floor(t * 12))
        // 이름표가 튀어나오는 순간: 그 지역 점이 번쩍 + 메뉴 색 고리가 퍼진다 (짬뽕 영상)
        if (T.burst) S.labels.forEach((lb) => burst(ctx, lb, (t - lb.at) / T.burst, cell))
        drawHud(ctx, S, {
          lit: new Set(lit.map((o) => o.id)),
          pops: S.labels.map((lb) => (t < lb.at ? 0 : Math.min(1, (t - lb.at) / T.pop))),
          riderFrame: Math.floor(t * 10) % 8,
        })
      })
    }
    return { w, h, fps: VIDEO.fps, frames, draw }
  })
}

// 이름표가 튀어나올 때 지도 쪽 효과. p: 0 → 1 (지나면 안 그림)
function burst(ctx, lb, p, cell) {
  if (p < 0 || p >= 1) return
  const color = menuColor(lb.menu)
  const [x, y] = lb.anchor
  ctx.save()
  // 지역 점 번쩍 (처음 40%)
  if (p < 0.4 && lb.dots) {
    ctx.globalAlpha = 1 - p / 0.4
    ctx.fillStyle = INTRO_FLASH
    ctx.shadowColor = color
    ctx.shadowBlur = cell * 1.5
    ctx.fill(lb.dots)
    ctx.shadowBlur = 0
  }
  // 도트 고리 두 겹이 퍼진다
  for (const [k, lag] of [[1, 0], [0.6, 0.18]]) {
    const q = (p - lag) / (1 - lag)
    if (q <= 0) continue
    const r = cell * (1.5 + 11 * k * (1 - (1 - q) ** 2))
    const n = Math.max(12, Math.round((r * Math.PI * 2) / (cell * 0.9)))
    ctx.globalAlpha = (1 - q) * 0.95
    ctx.fillStyle = color
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, cell * 0.34, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}
