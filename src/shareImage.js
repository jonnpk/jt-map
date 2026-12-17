import { buildGrid, buildMiniGrid, paintDots, strokeBorders } from './dotGrid.js'
import { rewind } from './regions.js'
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
import { JJ_SUBTITLE, PLACES_TITLE, TRAVEL_SUBTITLE, VISIT_RATE_LABEL } from './texts.js'
import { BOWL_MAX, JJ_PALETTE, MEANDER, MINI_BOWL, MENU_COLORS, bowlName, menuLabel, normalizeBowls } from './jjamppong.js'
import { SEOUL_ID, isSeoulGu, loadSeoulGu } from './seoulGu.js'
import { SCENE_H, SCENE_W, drawRiderFrame } from './Rider.jsx'
import { STAR_PIXELS } from './Stars.jsx'
import { CATEGORY_COLORS, categoryLabel, countByCategory } from './places.js'
import { cityUrl, readableUrl } from './cityLink.js'
import { STEAM_FROM, startSoupFx } from './soupFx.js'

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
//  map: 지도 자리(rect)·점 간격(cell)·울릉도 상자(inset)·짬뽕 서울 상자 자리(seoul)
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
    rider: { w: 340, beside: false },
    foot: { y: 1290 },
  },
  // 스토리: 정보 카드 위, 지도는 세로로 크게, 아래에 범례 카드와 그 옆 JONN (PC 화면의 "통계 | 캐릭터")
  story: {
    map: {
      rect: { x: 40, y: 480, w: 1000, h: 1060 },
      cell: 15,
      insetSize: [176, 110],
      inset: { x: 856, y: 490 },
      seoul: { min: 230, max: 330, area: [40, 700, 330, 1300] },
    },
    card: { x: 56, y: 96, w: 968, s: 1.15, wide: true },
    legend: { x: 56, w: 380, bottom: 1810 },
    rider: { w: 400, beside: true },
    foot: { y: 1872 },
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

// 서울 25개 구 모양 (짬뽕 그림의 서울 상자·서울 카드). 못 받으면 구 없이 그린다.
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
function character(ctx, x, y, cell, variant) {
  const pic = document.createElement('canvas')
  pic.width = SCENE_W * cell
  pic.height = SCENE_H * cell
  // 2번째 장면: 바퀴살·김이 가장 보기 좋게 잡힌 순간
  drawRiderFrame(pic.getContext('2d'), 2, cell, 'round', variant)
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

// 짬뽕 모드: 바다 = 국물 물결 + 떠다니는 건더기 + 그릇 3개 지역 위 김 (화면 soupFx.js 의 멈춘 한 장면)
// avoid: 건더기가 피할 상자들 (카드·범례·캐릭터)
function soupLayer(ctx, grid, features, starMap, avoid) {
  const fx = document.createElement('canvas')
  const hot = features.flatMap((f, i) => (starsOf(starMap, f.properties.id) >= STEAM_FROM ? [i] : []))
  startSoupFx(fx, grid, { hot, still: true, avoid })
  ctx.drawImage(fx, 0, 0, grid.w, grid.h)
}

// ── 인스타용(feed / story): 사이트 첫 화면 그대로 ───────────────
function drawStats(ctx, format, starMap, features, { jj = false, shops = 0, gu = [] } = {}) {
  const L = LAYOUTS[format]
  const { w, h } = SHARE_FORMATS[format]
  const ids = features.map((f) => f.properties.id)
  const { total, visited, none, percent, byStars } = summarize(starMap, ids)
  const hi = accent()

  // 자리 먼저 재기: 정보 카드·범례 카드·캐릭터 (지도 건더기가 이 자리를 피한다)
  const C = L.card
  const s = C.s
  const band = jj ? MEANDER.length * 4 : 0
  const big = Math.round(132 * s)
  const cardH = Math.round(band + (C.wide ? 300 : 404) * s)
  const card = { x: C.x, y: C.y, w: C.w, h: cardH }

  const LG = L.legend
  const legendH = jj ? 250 : 236
  const legend = { x: LG.x, y: LG.bottom - legendH, w: LG.w, h: legendH }

  const variant = jj ? 'soup' : 'bike'
  const cell = characterCell(L.rider.w)
  const rw = SCENE_W * cell
  const rh = SCENE_H * cell
  // 좁은 판(피드): 범례 카드 위에 올라탄다 (도로 점선이 카드 윗변에 닿게) / 스토리: 범례 카드 오른쪽 옆 (발밑 = 카드 아래 끝)
  const rider = L.rider.beside
    ? { x: legend.x + legend.w + 24, y: legend.y + legend.h - rh + (jj ? cell * 3 : 0), w: rw, h: rh }
    : { x: legend.x + (legend.w - rw) / 2, y: legend.y - rh + cell * (jj ? 4 : 1), w: rw, h: rh }

  // 1) 지도: 굵은 점 + 별점 색 + 5점 빛번짐 + 시·도 경계선 (짬뽕 모드는 서울 25개 구 상자까지)
  const all = jj && gu.length ? [...features, ...gu] : features
  const grid = buildGrid(all, w, h, { mobile: false, ...L.map, seoul: jj ? L.map.seoul : undefined })
  paintDots(ctx, grid, all, starMap, grid.cell * 1.3)
  if (jj) soupLayer(ctx, grid, all, starMap, [card, legend, rider])
  strokeBorders(ctx, grid, Math.max(1, Math.round(grid.cell / 7)))
  insetLabels(ctx, grid, 18)
  if (grid.seoul) {
    // 서울 상자 이름표 (화면과 같게: "서울  구별 최고 그릇")
    const b = grid.seoul
    const bw = write(ctx, '서울', b.x + 10, b.y + 26, { size: 20, bold: true })
    write(ctx, '구별 최고 그릇', b.x + 22 + bw, b.y + 26, { size: 16, color: MUTED })
  }

  // 2) 정보 카드: 로고·모드·부제 / 큰 숫자 / 여정 / 진행 바
  const pad = Math.round(34 * s)
  panel(ctx, card, { meander: jj })
  const x = card.x + pad
  const right = card.x + card.w - pad
  let y = card.y + band + pad + Math.round(40 * s)
  logo(ctx, x, y, Math.round(44 * s))
  modeChip(ctx, right, y, jj, s)
  y += Math.round(40 * s)
  write(ctx, jj ? JJ_SUBTITLE : TRAVEL_SUBTITLE, x, y, { size: Math.round(22 * s), color: MUTED })

  // "여정 24%" / 짬뽕: "짬뽕집 14곳 · 4%"
  const rate = (rx, ry) => {
    const size = Math.round(28 * s)
    if (jj) {
      let cx = rx
      cx += write(ctx, '짬뽕집 ', cx, ry, { size })
      cx += write(ctx, String(shops), cx, ry, { size, bold: true, color: hi })
      write(ctx, `곳 · ${percent}%`, cx, ry, { size })
    } else {
      const pw = write(ctx, `${VISIT_RATE_LABEL} `, rx, ry, { size })
      write(ctx, `${percent}%`, rx + pw, ry, { size, bold: true, color: hi, glow: 12 })
    }
  }
  const bar = (bx, by, bw) => {
    if (jj) bowlBar(ctx, bx, by, bw, hpCells(starMap, ids, HP_BOWLS))
    else hpBar(ctx, bx, by, bw, C.wide ? 20 : 18, hpCells(starMap, ids, HP_CELLS))
  }
  // 큰 숫자 "39 / 161"
  y += Math.round(30 * s) + big
  const bw = write(ctx, String(visited), x - 4, y, { size: big, bold: true })
  write(ctx, ` / ${total}`, x + bw, y, { size: Math.round(big / 3), color: MUTED })
  if (C.wide) {
    // 스토리: 여정·진행 바는 큰 숫자 오른쪽 넓은 자리
    const rx = x + 420
    rate(rx, y - Math.round(62 * s))
    bar(rx, y - Math.round(38 * s), right - rx)
  } else {
    rate(x, y + Math.round(52 * s))
    bar(x, y + Math.round(78 * s), right - x)
  }

  // 3) JONN: 범례 카드에 올라타거나 옆에 (카드보다 먼저 그려서 도로 점선이 카드 테두리 밑으로)
  character(ctx, rider.x, rider.y, cell, variant)

  // 4) 범례 카드: "별점별 지역 수" — 단계마다 지역 수만큼 쌓인 작은 점 막대 + 맨 아래 색 점 (화면과 같다.
  //    2026-12-15: 숫자로 쓰면 방문자가 점수로 읽어서 화면은 막대로 바꿨다)
  panel(ctx, legend)
  const lx = legend.x + 26
  const lr = legend.x + legend.w - 26
  let ly = legend.y + 40
  write(ctx, jj ? '그릇별 지역 수' : '별점별 지역 수', lx, ly, { size: 19, color: MUTED })
  const steps = levels()
  const max = Math.max(0, ...steps.map((v) => byStars[v]))
  const barDot = 8
  const barGap = 3
  const barTop = ly + 22
  const barBase = barTop + BAR_ROWS * barDot + (BAR_ROWS - 1) * barGap // 막대 맨 아래
  const rows = (n) => (n && max ? Math.max(1, Math.round((n / max) * BAR_ROWS)) : 0)
  if (jj) {
    // 짬뽕: 칸마다 막대 + 그릇 3칸 중 n칸 + 단계 이름
    const colW = (lr - lx) / steps.length
    steps.forEach((v, i) => {
      const cx = lx + colW * (i + 0.5)
      ctx.fillStyle = colorOf(v)
      for (let k = 0; k < rows(byStars[v]); k++) {
        ctx.beginPath()
        ctx.arc(cx, barBase - barDot / 2 - k * (barDot + barGap), barDot / 2, 0, Math.PI * 2)
        ctx.fill()
      }
      const bw = BOWL_MAX * 7 * 3 + (BOWL_MAX - 1) * 8
      bowlRow(ctx, cx - bw / 2, barBase + 12, 3, v)
      write(ctx, bowlName(v), cx, barBase + 54, { size: 17, color: byStars[v] ? TEXT : FAINT, align: 'center' })
    })
    ly = barBase + 84
  } else {
    // 여행: 0.5 ●●●●●●●●●● 5
    const ew = write(ctx, '0.5', lx, barBase + 24, { size: 17, color: MUTED })
    write(ctx, '5', lr, barBase + 24, { size: 17, color: MUTED, align: 'right' })
    const c0 = lx + ew + 14
    const c1 = lr - 24
    const colW = (c1 - c0) / steps.length
    steps.forEach((v, i) => {
      const cx = c0 + colW * (i + 0.5)
      ctx.fillStyle = colorOf(v)
      for (let k = 0; k < rows(byStars[v]); k++) {
        ctx.beginPath()
        ctx.arc(cx, barBase - barDot / 2 - k * (barDot + barGap), barDot / 2, 0, Math.PI * 2)
        ctx.fill()
      }
      dot(ctx, cx, barBase + 18, 8, v)
    })
    ly = barBase + 50
  }
  // 점선 + 안 가봄 N곳
  ctx.strokeStyle = noneColor()
  ctx.lineWidth = 2
  ctx.setLineDash([6, 6])
  ctx.beginPath()
  ctx.moveTo(lx, ly)
  ctx.lineTo(lr, ly)
  ctx.stroke()
  ctx.setLineDash([])
  ly += 42
  ctx.fillStyle = colorOf(0)
  ctx.beginPath()
  ctx.arc(lx + 9, ly - 8, 9, 0, Math.PI * 2)
  ctx.fill()
  write(ctx, jj ? '안 먹어봄' : '안 가봄', lx + 30, ly, { size: 22 })
  write(ctx, `${none}곳`, lr, ly, { size: 22, color: MUTED, align: 'right' })

  // 5) 맨 아래: 주소, 날짜, 출처
  const fy = L.foot.y
  write(ctx, SITE_URL, C.x, fy, { size: 28, bold: true, color: hi, glow: 10 })
  write(ctx, `${today()} 기준`, w - C.x, fy, { size: 22, color: MUTED, align: 'right' })
  write(ctx, CREDIT, C.x, fy + 34, { size: 15, color: FAINT })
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
export async function renderShareImage(format, starMap = new Map(), { mode = 'travel', shops = 0, city = null } = {}) {
  const jj = mode === 'jj' && format !== 'og'
  const [features, , gu] = await Promise.all([loadFeatures(), loadFonts(), jj ? loadGu() : []])
  // 화면이 지금 어느 모드든 상관없이 이 그림의 색 묶음으로 잠깐 바꿔 끼우고, 다 그리면 되돌린다
  const before = getPalette()
  setPalette(jj ? JJ_PALETTE : null)
  ;({ text: TEXT, muted: MUTED, faint: FAINT } = INK[jj ? 'jj' : 'travel'])
  try {
    if (city) return drawCity(format, features, city, { jj, starMap: starMap ?? new Map(), gu })
    return draw(format, starMap ?? new Map(), features, { jj, shops, gu })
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
function paintWindow(grid, features, index, starMap, lit, litStars, jj, guStyle = null) {
  const pic = document.createElement('canvas')
  pic.width = grid.w
  pic.height = grid.h
  const ctx = pic.getContext('2d')
  const starsFor = (f) => (lit.has(f.properties.id) ? litStars(f) : starsOf(starMap, f.properties.id))
  paintDots(ctx, grid, features, starMap, grid.cell * 1.3, starsFor)
  if (jj) soupLayer(ctx, grid, features, new Map(features.map((f) => [f.properties.id, starsFor(f)])), [])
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
  const seoulCard = jj && gu.length && (region.id === SEOUL_ID || isSeoulGu(region.id))
  let pic
  if (seoulCard) {
    // 서울 25개 구 지도 (휴대폰 서울 팝업처럼): 구마다 그 구 최고 그릇 수, 구 카드는 그 구에 흰 고리
    const side = Math.min(w - 120, win.h - 140)
    const rect = { x: (w - side * 1.15) / 2, y: (cardY - side) / 2 + 10, w: side * 1.15, h: side }
    const grid = buildMiniGrid(gu, w, win.h, rect, Math.round(L.cell * 0.9))
    const gi = gu.findIndex((f) => f.properties.id === region.id)
    const litSet = new Set(gi >= 0 ? [region.id] : [])
    pic = paintWindow(grid, gu, gi, starMap, litSet, () => lit, jj, { color: 'rgba(236, 230, 232, 0.45)', width: 2 })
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
