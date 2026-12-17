import { buildGrid, paintDots, strokeBorders } from './dotGrid.js'
import { rewind } from './regions.js'
import {
  BOARD,
  colorOf,
  getPalette,
  glows,
  hpCells,
  levelMax,
  levels,
  setPalette,
  starText,
  summarize,
} from './visitStatus.js'
import { JJ_SUBTITLE, PLACES_TITLE, TRAVEL_SUBTITLE, VISIT_RATE_LABEL } from './texts.js'
import { BOWL_MAX, JJ_PALETTE, MEANDER, bowlName, normalizeBowls } from './jjamppong.js'
import { SEOUL_ID, isSeoulGu } from './seoulGu.js'
import { MINI_BOWL } from './jjamppong.js'
import { SCENE_H, SCENE_W, drawRiderFrame } from './Rider.jsx'
import { STAR_PIXELS } from './Stars.jsx'
import { CATEGORY_COLORS, categoryLabel, countByCategory } from './places.js'
import { MENU_COLORS, menuLabel } from './jjamppong.js'
import { cityUrl, readableUrl } from './cityLink.js'

// ─────────────────────────────────────────────────────────────
// 공유용 그림 만들기.
// 화면에 보이는 도트 지도를 "사진 한 장"으로 다시 그린다.
//  - feed  : 인스타 피드 (세로 4:5, 1080×1350)
//  - story : 인스타 스토리 (세로 9:16, 1080×1920)
//  - city  : 도시 카드 (options.city 가 있을 때, feed·story 판형). 도시 이름·별점·장소 목록·지도 속 위치 (아래 drawCity)
//  - og    : 카톡 등에 링크를 붙이면 뜨는 미리보기 (가로 1200×630).
//            실제 사이트처럼 굵은 둥근 점 + 별점별로 불 들어온 지도 + 시·도 경계선 (2026-12-17 JONN 요청).
//            숫자는 안 쓴다. 그림 파일은 scripts/make-og.cjs 로 만든 그날의 방문 기록 "사진"이다.
// 여행 모드 그림에는 슈퍼커브 탄 JONN, 짬뽕 모드 그림에는 짬뽕 국물 속 JONN이
// 사진 귀퉁이의 사인처럼 범례 위에 앉아 있다 (화면에서 범례 카드 위에 올라탄 것과 같은 자리).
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
const HP_CELLS = 32 // 진행 바 칸 수 (화면 Hud.jsx와 같게)
const HP_BOWLS = 20 // 짬뽕 모드 진행 바 그릇 수 (화면 Hud.jsx와 같게)
const accent = () => colorOf(levelMax()) // 가장 밝은 강조색 (여행 = 형광 라임, 짬뽕 = 고추기름 레드)

// 캐릭터(JONN) 자리: 범례 바로 위, 오른쪽 끝에 맞춘다. w = 그림 폭(px)
// 짬뽕 그릇 장면은 그림 둘레 여백이 더 커서 조금 크게 찍는다
const CHARACTER = { feed: { bike: 236, soup: 270 }, story: { bike: 266, soup: 300 } }

export const SHARE_FORMATS = {
  feed: { label: '피드 4:5', w: 1080, h: 1350 },
  story: { label: '스토리 9:16', w: 1080, h: 1920 },
  og: { label: '링크 미리보기', w: 1200, h: 630 },
}

// 판형마다 지도 자리(rect)와 점 간격(cell), 글자 위치를 정한다.
const LAYOUTS = {
  feed: {
    map: { rect: { x: 150, y: 120, w: 880, h: 1100 }, cell: 11, insetSize: [190, 118] },
    head: { x: 64, y: 96 },
    legend: { x: 760, y: 1050 },
    foot: { y: 1286 },
  },
  // 스토리: 지도를 세로로 크게 (2026-12-16 JONN: 위아래 여백이 너무 넓다). 위아래 여백은 약 130px만 남긴다
  story: {
    map: { rect: { x: 20, y: 560, w: 900, h: 1190 }, cell: 12, insetSize: [190, 118] },
    head: { x: 64, y: 200 },
    legend: { x: 760, y: 1600 },
    foot: { y: 1790 },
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
  write(ctx, 'MAP', cx, y, { size, bold: true })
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

// 짬뽕 모드: 그림 맨 위에 중국집 그릇의 빨간 번개무늬 띠 (화면 카드 윗변과 같은 무늬)
function meanderBand(ctx, w, px) {
  ctx.fillStyle = JJ_PALETTE.shades[4]
  const tile = MEANDER[0].length
  for (let tx = 0; tx * tile * px < w; tx++)
    MEANDER.forEach((row, r) =>
      [...row].forEach((c, k) => c === '#' && ctx.fillRect((tx * tile + k) * px, r * px, px, px)),
    )
}

// JONN 캐릭터 한 장면을 (x, y)에 폭 w로 그린다. 화면 애니메이션(Rider.jsx)의 한 장면을 그대로 찍는다.
// variant: 'bike' 슈퍼커브 / 'soup' 짬뽕 국물 속
function character(ctx, x, y, w, variant) {
  const cell = Math.max(1, Math.round(w / SCENE_W))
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

// 범례용 동그란 점 (5점이면 빛번짐)
function dot(ctx, x, y, r, stars) {
  const color = colorOf(stars)
  ctx.fillStyle = color
  if (glows(stars)) {
    ctx.shadowColor = color
    ctx.shadowBlur = r * 1.6
  }
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0
}

// 인스타용(feed / story): 로고, 큰 숫자, 진행 바, 지도, 범례, JONN, 주소
// jj: 짬뽕 모드 그림인지 / shops: 기록한 짬뽕집 수
function drawStats(ctx, format, starMap, ids, { jj = false, shops = 0 } = {}) {
  const L = LAYOUTS[format]
  const { w } = SHARE_FORMATS[format]
  const { total, visited, none, percent, byStars } = summarize(starMap, ids)
  const { x, y } = L.head
  const hi = accent()

  logo(ctx, x, y, 44)
  write(ctx, jj ? JJ_SUBTITLE : TRAVEL_SUBTITLE, x, y + 44, { size: 22, color: MUTED })

  // 큰 숫자 "43 / 161"
  const big = format === 'story' ? 176 : 132
  const by = y + 44 + 30 + big
  const bw = write(ctx, String(visited), x - 4, by, { size: big, bold: true })
  write(ctx, ` / ${total}`, x + bw, by, { size: Math.round(big / 3), color: MUTED })

  // "여정 27%" / 짬뽕: "짬뽕집 12곳 · 8%"
  const py = by + 50
  if (jj) {
    let cx = x
    cx += write(ctx, '짬뽕집 ', cx, py, { size: 26 })
    cx += write(ctx, String(shops), cx, py, { size: 26, bold: true, color: hi })
    write(ctx, `곳 · ${percent}%`, cx, py, { size: 26 })
  } else {
    const pw = write(ctx, `${VISIT_RATE_LABEL} `, x, py, { size: 26 })
    write(ctx, `${percent}%`, x + pw, py, { size: 26, bold: true, color: hi })
  }

  // 진행 바: 스토리는 가로 전체, 피드는 왼쪽 카드 폭만큼. 짬뽕 모드는 그릇 모양
  const barW = format === 'story' ? w - x * 2 : 340
  if (jj) bowlBar(ctx, x, py + 22, format === 'story' ? barW : 380, hpCells(starMap, ids, HP_BOWLS))
  else hpBar(ctx, x, py + 24, barW, 16, hpCells(starMap, ids, HP_CELLS))

  // 범례 (오른쪽 아래 바다 자리): 점수 색 10칸 + 칸마다 지역 수, 안 가봄(안 먹어봄)
  const lx = L.legend.x
  const right = w - 64
  let ly = L.legend.y

  // JONN: 범례 위에 올라타 있다 (오른쪽 끝 맞춤). 짬뽕 그릇은 김 자리 여백이 있어서 조금 더 내려 앉힌다
  const variant = jj ? 'soup' : 'bike'
  const cw = CHARACTER[format][variant]
  const cellPx = Math.max(1, Math.round(cw / SCENE_W))
  const ch = SCENE_H * cellPx
  character(ctx, right - SCENE_W * cellPx + cellPx * 2, ly - 36 - ch + (jj ? cellPx * 4 : 0), cw, variant)

  write(ctx, jj ? '그릇 수' : '별점', lx, ly, { size: 18, color: MUTED })
  write(ctx, jj ? '맛집 → 인생짬뽕' : '0.5 → 5', right, ly, { size: 16, color: FAINT, align: 'right' })
  ly += 30
  // 칸마다 색 점(짬뽕은 그 단계의 그릇 그림) + 그 아래 지역 수
  const steps = levels()
  const bowlPx = 3
  const bowlW = BOWL_MAX * 7 * bowlPx + (BOWL_MAX - 1) * Math.round(bowlPx * 2.5)
  const step = jj ? (right - lx - bowlW) / (steps.length - 1) : (right - lx - 16) / (steps.length - 1)
  steps.forEach((s, i) => {
    const cx = jj ? lx + bowlW / 2 + i * step : lx + 8 + i * step
    if (jj) bowlRow(ctx, cx - bowlW / 2, ly - 14, bowlPx, s)
    else dot(ctx, cx, ly - 7, 7, s)
    const n = byStars[s]
    // 짬뽕: 단계 이름 + 지역 수 (예: "찐맛집 4")
    write(ctx, jj ? `${bowlName(s)} ${n}` : String(n), cx, ly + 26, { size: 16, color: n ? TEXT : FAINT, align: 'center' })
  })
  ly += 82
  ctx.fillStyle = colorOf(0)
  ctx.beginPath()
  ctx.arc(lx + 9, ly - 8, 9, 0, Math.PI * 2)
  ctx.fill()
  write(ctx, jj ? '안 먹어봄' : '안 가봄', lx + 32, ly, { size: 22 })
  write(ctx, String(none), right, ly, { size: 22, color: MUTED, align: 'right' })

  // 맨 아래: 주소, 날짜, 출처
  const fy = L.foot.y
  write(ctx, SITE_URL, x, fy, { size: 26, bold: true, color: hi })
  write(ctx, `${today()} 기준`, w - 64, fy, { size: 22, color: MUTED, align: 'right' })
  write(ctx, CREDIT, x, fy + 34, { size: 15, color: FAINT })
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
// starMap: 지역 id → 별점 (짬뽕 모드면 지역 id → 최고 짬뽕 점수)
// mode: 'travel' 여행 | 'jj' 짬뽕 모드 (빨간 색 묶음 + 짬뽕 문구 + 국물 속 JONN) / shops: 기록한 짬뽕집 수
// city: 도시 카드로 그릴 때 { region, stars, places, shops } (도시 정보 시트의 공유하기, src/CityShare.jsx)
export async function renderShareImage(format, starMap = new Map(), { mode = 'travel', shops = 0, city = null } = {}) {
  const [features] = await Promise.all([loadFeatures(), loadFonts()])
  // 화면이 지금 어느 모드든 상관없이 이 그림의 색 묶음으로 잠깐 바꿔 끼우고, 다 그리면 되돌린다
  const jj = mode === 'jj' && format !== 'og'
  const before = getPalette()
  setPalette(jj ? JJ_PALETTE : null)
  ;({ text: TEXT, muted: MUTED, faint: FAINT } = INK[jj ? 'jj' : 'travel'])
  try {
    return city ? drawCity(format, features, city, { jj }) : draw(format, starMap, features, { jj, shops })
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

  const grid = buildGrid(features, w, h, { mobile: false, ...LAYOUTS[format].map })
  if (format === 'og') {
    // 대표 그림: 화면 지도와 똑같이 별점별 색 + 5점 빛번짐 + 시·도 경계선 (숫자는 안 씀)
    paintDots(ctx, grid, features, starMap, grid.cell * 1.4)
    strokeBorders(ctx, grid, Math.max(1, Math.round(grid.cell / 7)))
    insetLabels(ctx, grid, 14)
    drawBrand(ctx, features.length)
  } else {
    paintDots(ctx, grid, features, starMap, grid.cell)
    strokeBorders(ctx, grid, Math.max(1, Math.round(grid.cell / 7))) // 시·도 경계선 (화면 지도와 같은 계단 선)
    insetLabels(ctx, grid, 18)
    if (opts.jj) meanderBand(ctx, w, 4)
    drawStats(ctx, format, starMap, features.map((f) => f.properties.id), opts)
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
// 도시 카드: 도시 정보 시트에 보이는 것(이름·별점·JONN's Pick 목록)을 그림 한 장으로.
// 지도는 작은 전국 도트 지도 위에 이 도시만 빛나게 (범례 별점 거르기와 같은 모습) → "어디쯤인지"가 한눈에.
// 짬뽕 모드는 짬뽕집 목록(대표 메뉴·점수) + 빨간 번개무늬 띠 + 국물 속 JONN.
// 장소가 많으면 판형에 들어가는 만큼만 쓰고 "외 N곳"으로 줄인다 (전체 목록은 사이트에서).
// ─────────────────────────────────────────────────────────────
const CITY_LAYOUTS = {
  feed: {
    head: 96, // 로고 줄
    name: { y: 250, max: 112, width: 540 }, // 시도 → 이름 → 별 (이름 글자 크기는 폭에 맞춰 줄어든다)
    map: { rect: { x: 590, y: 140, w: 400, h: 560 }, cell: 8, insetSize: [96, 62] },
    list: { y: 740, rows: 7, step: 52, width: 660 },
    emptyMap: { x: 220, y: 520, w: 640, h: 640 }, // 목록이 없을 때 지도를 아래쪽 빈자리에 크게
    foot: 1286,
    character: { bike: 236, soup: 270 },
  },
  story: {
    head: 280,
    name: { y: 380, max: 128, width: 952 },
    map: { rect: { x: 250, y: 630, w: 580, h: 470 }, cell: 11, insetSize: [120, 76] },
    list: { y: 1225, rows: 6, step: 52, width: 700 },
    emptyMap: { x: 140, y: 660, w: 800, h: 900 },
    foot: 1666,
    character: { bike: 250, soup: 284 },
  },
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

// 이 도시가 지도 어디쯤인지 표시하는 고리 (작은 도시는 점이 몇 개뿐이라 고리가 있어야 눈에 띈다)
function cityRing(ctx, grid, i, color) {
  const cells = grid.cellsOf[i]
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const k of cells) {
    const x = ((k % grid.cols) + 0.5) * grid.cell
    const y = (Math.floor(k / grid.cols) + 0.5) * grid.cell
    ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
  }
  if (x0 === Infinity) [x0, y0, x1, y1] = [...grid.centroids[i], ...grid.centroids[i]]
  const r = Math.max(x1 - x0, y1 - y0) / 2 + grid.cell * 2.4
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.setLineDash([4, 5])
  ctx.beginPath()
  ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
}

function drawCity(format, features, city, { jj }) {
  const { w, h } = SHARE_FORMATS[format]
  const L = CITY_LAYOUTS[format]
  const { region, stars = 0, places = [], shops = [] } = city
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const x = 64
  const right = w - 64
  const hi = accent()

  // 1) 작은 전국 지도: 다른 지역은 모두 '안 가봄' 색으로 깔고, 이 도시만 자기 별점 색으로 빛나게
  //    (paintDots가 바탕까지 칠하니까 맨 먼저 그린다)
  const list = jj ? shops : places
  const mapSpot = list.length ? L.map : { ...L.map, rect: L.emptyMap, cell: L.map.cell + 2 }
  const grid = buildGrid(features, w, h, { mobile: false, ...mapSpot })
  // 서울 구 카드(짬뽕 모드)는 전국 지도에서 서울을 빛나게 (작은 전국 지도엔 구가 없으니까)
  const mapId = isSeoulGu(region.id) ? SEOUL_ID : region.id
  const index = features.findIndex((f) => f.properties.id === mapId)
  const lit = stars || levels()[0]
  paintDots(ctx, grid, features, new Map(), grid.cell, () => 0)
  strokeBorders(ctx, grid, Math.max(1, Math.round(grid.cell / 7))) // 시·도 경계선 (어느 도쯤인지 감 잡기)
  if (index >= 0) {
    const color = colorOf(lit)
    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = grid.cell * 1.6
    const dots = new Path2D()
    for (const k of grid.cellsOf[index]) {
      const cx = ((k % grid.cols) + 0.5) * grid.cell
      const cy = (Math.floor(k / grid.cols) + 0.5) * grid.cell
      dots.moveTo(cx + grid.cell * 0.42, cy)
      dots.arc(cx, cy, grid.cell * 0.42, 0, Math.PI * 2)
    }
    ctx.fill(dots)
    ctx.fill(dots) // 두 번 칠해서 빛번짐을 진하게
    ctx.shadowBlur = 0
    cityRing(ctx, grid, index, color)
  }
  insetLabels(ctx, grid, 13)
  if (jj) meanderBand(ctx, w, 4)

  // 2) 로고 줄
  logo(ctx, x, L.head, 44)
  write(ctx, jj ? 'JONN의 짬뽕 기록' : PLACES_TITLE, right, L.head, { size: 22, color: MUTED, align: 'right' })

  // 3) 시도 → 도시 이름(폭에 맞춰 글자 크기를 줄인다) → 별
  let y = L.name.y
  if (region.sido) write(ctx, region.sido, x, y, { size: 24, color: MUTED })
  let size = L.name.max
  ctx.font = `700 ${size}px ${FONT}, sans-serif`
  while (size > 56 && ctx.measureText(region.label).width > L.name.width) {
    size -= 4
    ctx.font = `700 ${size}px ${FONT}, sans-serif`
  }
  y += 24 + size
  write(ctx, region.label, x - 4, y, { size, bold: true })
  y += 34
  const starSize = format === 'story' ? 52 : 44
  if (stars && jj) {
    // 짬뽕: "최고" + 그릇 3칸 중 n칸 (빈 그릇 칸이 같이 보여서 3개가 최고라는 게 보인다)
    const bw = write(ctx, '최고 ', x, y + starSize * 0.86, { size: 26, color: MUTED })
    const rw = bowlRow(ctx, x + bw + 6, y + starSize * 0.12, Math.round(starSize / 7), stars)
    write(ctx, bowlName(stars), x + bw + 6 + rw + 22, y + starSize * 0.86, { size: 40, bold: true, color: hi, glow: glows(stars) ? 16 : 0 })
  } else if (stars) {
    const sw = starRow(ctx, x, y, starSize, stars)
    const tx = x + sw + 22
    const ty = y + starSize * 0.86
    // 여행 = "별 4.5" ('점'을 붙이면 지역을 평가하는 느낌이라 뺀다)
    write(ctx, `별 ${starText(stars)}`, tx, ty, { size: 40, bold: true, color: hi, glow: glows(stars) ? 16 : 0 })
  } else {
    write(ctx, jj ? '아직 안 먹어봄' : '안 가봄', x, y + starSize * 0.8, { size: 32, color: MUTED })
  }

  // 4) 목록: JONN's Pick 장소 / 짬뽕집
  const { rows, step } = L.list
  let ly = L.list.y
  const title = jj ? '짬뽕 기록' : PLACES_TITLE
  if (list.length) {
    const tw = write(ctx, `${title} `, x, ly, { size: 28, bold: true })
    write(ctx, String(list.length), x + tw, ly, { size: 28, bold: true, color: hi })
    // 분류별 개수 (여행) — 화면 시트 제목 줄의 "관광지 7 · 카페 3"과 같다
    if (!jj) {
      let cx = x
      for (const [c, n] of countByCategory(list)) {
        ctx.fillStyle = CATEGORY_COLORS[c]
        ctx.beginPath()
        ctx.arc(cx + 6, ly + 38 - 7, 6, 0, Math.PI * 2)
        ctx.fill()
        cx += 18
        cx += write(ctx, `${categoryLabel(c)} ${n}`, cx, ly + 38, { size: 19, color: MUTED }) + 22
      }
    }
    ly += jj ? 70 : 100
    const shown = list.length > rows ? list.slice(0, rows - 1) : list // 넘치면 마지막 줄은 "외 N곳"
    for (const item of shown) {
      let cx = x
      if (jj) {
        // 대표 메뉴를 안 적은 집은 흐린 [짬뽕] 꼬리표 (화면과 같게, 이름 줄이 가지런하게)
        cx += tag(ctx, item.menu ? menuLabel(item.menu) : '짬뽕', cx, ly - 2, item.menu ? menuColor(item.menu) : FAINT, 18) + 16
      } else {
        cx += tag(ctx, categoryLabel(item.category), cx, ly - 2, CATEGORY_COLORS[item.category] ?? MUTED, 18) + 18
      }
      const scoreW = jj ? 190 : 0
      ctx.font = `400 29px ${FONT}, sans-serif`
      write(ctx, fitText(ctx, item.name, x + L.list.width - cx - scoreW), cx, ly, { size: 29 })
      if (jj) {
        const b = normalizeBowls(item.bowls)
        const bx = x + L.list.width - (BOWL_MAX * 21 + (BOWL_MAX - 1) * 8)
        bowlRow(ctx, bx, ly - 16, 3, b)
        write(ctx, bowlName(b), bx - 12, ly, { size: 20, color: MUTED, align: 'right' })
      }
      ly += step
    }
    if (list.length > rows) write(ctx, `외 ${list.length - shown.length}곳은 jt-map.com 에서`, x, ly, { size: 22, color: MUTED })
  }

  // 5) JONN 캐릭터: 오른쪽 아래, 주소 줄 위에 사인처럼
  const variant = jj ? 'soup' : 'bike'
  const cw = L.character[variant]
  const cellPx = Math.max(1, Math.round(cw / SCENE_W))
  const ch = SCENE_H * cellPx
  character(ctx, right - SCENE_W * cellPx + cellPx * 2, L.foot - 56 - ch + (jj ? cellPx * 4 : 0), cw, variant)

  // 6) 맨 아래: 이 도시 링크 (사이트에서 이 도시 정보가 바로 열린다), 날짜, 출처
  const link = readableUrl(cityUrl(`https://${SITE_URL}`, region, jj ? 'jj' : 'travel')).replace('https://', '')
  ctx.font = `700 26px ${FONT}, sans-serif`
  write(ctx, fitText(ctx, link, right - x - 200), x, L.foot, { size: 26, bold: true, color: hi })
  write(ctx, `${today()} 기준`, right, L.foot, { size: 22, color: MUTED, align: 'right' })
  write(ctx, CREDIT, x, L.foot + 34, { size: 15, color: FAINT })
  return canvas
}

// 대표 메뉴 꼬리표 색: 해물짬뽕은 CSS 변수(var(--high))라서 캔버스에선 지금 팔레트의 가장 밝은 빨강으로
const menuColor = (menu) => (MENU_COLORS[menu]?.startsWith('var(') ? accent() : (MENU_COLORS[menu] ?? MUTED))
