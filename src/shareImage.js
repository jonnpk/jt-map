import { buildGrid, paintDots } from './dotGrid.js'
import { rewind } from './regions.js'
import {
  BOARD,
  STAR_MAX,
  STAR_VALUES,
  colorOf,
  getPalette,
  glows,
  hpCells,
  setPalette,
  summarize,
} from './visitStatus.js'
import { VISIT_RATE_LABEL } from './texts.js'
import { JJ_PALETTE, MEANDER } from './jjamppong.js'
import { MINI_BOWL } from './JjBits.jsx'
import { SCENE_H, SCENE_W, drawRiderFrame } from './Rider.jsx'

// ─────────────────────────────────────────────────────────────
// 공유용 그림 만들기.
// 화면에 보이는 도트 지도를 "사진 한 장"으로 다시 그린다.
//  - feed  : 인스타 피드 (세로 4:5, 1080×1350)
//  - story : 인스타 스토리 (세로 9:16, 1080×1920)
//  - og    : 카톡 등에 링크를 붙이면 뜨는 미리보기 (가로 1200×630).
//            방문 기록과 상관없는 "대표 그림"이라 숫자 없이 지도 전체를 라임색으로 칠한다.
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
const accent = () => colorOf(STAR_MAX) // 가장 밝은 강조색 (여행 = 형광 라임, 짬뽕 = 고추기름 레드)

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
  og: {
    map: { rect: { x: 640, y: 34, w: 500, h: 562 }, cell: 7, insetSize: [110, 70] },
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
  ctx.fillStyle = colorOf(4)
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
  write(ctx, jj ? 'JONN이 먹어본 전국 짬뽕' : 'JONN이 다녀온 대한민국', x, y + 44, { size: 22, color: MUTED })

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

  write(ctx, jj ? '짬뽕 점수' : '별점', lx, ly, { size: 18, color: MUTED })
  write(ctx, '0.5 → 5', right, ly, { size: 16, color: FAINT, align: 'right' })
  ly += 30
  const step = (right - lx - 16) / (STAR_VALUES.length - 1)
  STAR_VALUES.forEach((s, i) => {
    const cx = lx + 8 + i * step
    dot(ctx, cx, ly - 7, 7, s)
    const n = byStars[s]
    write(ctx, String(n), cx, ly + 26, { size: 16, color: n ? TEXT : FAINT, align: 'center' })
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

// 링크 미리보기(og): 왼쪽 글자, 오른쪽 라임색 지도
function drawBrand(ctx, total) {
  const x = 72
  logo(ctx, x, 212, 88)
  write(ctx, 'JONN이 다녀온 대한민국', x, 282, { size: 33 })
  write(ctx, `시·군 ${total}곳, 가본 곳과 안 가본 곳을`, x, 352, { size: 22, color: MUTED })
  write(ctx, '도트 지도로 한눈에', x, 386, { size: 22, color: MUTED })
  write(ctx, SITE_URL, x, 540, { size: 26, bold: true, color: accent() })
}

// 그림 한 장을 만들어 캔버스로 돌려준다.
// starMap: 지역 id → 별점 (짬뽕 모드면 지역 id → 최고 짬뽕 점수, 'og'에서는 안 씀)
// mode: 'travel' 여행 | 'jj' 짬뽕 모드 (빨간 색 묶음 + 짬뽕 문구 + 국물 속 JONN) / shops: 기록한 짬뽕집 수
export async function renderShareImage(format, starMap = new Map(), { mode = 'travel', shops = 0 } = {}) {
  const [features] = await Promise.all([loadFeatures(), loadFonts()])
  // 화면이 지금 어느 모드든 상관없이 이 그림의 색 묶음으로 잠깐 바꿔 끼우고, 다 그리면 되돌린다
  const jj = mode === 'jj' && format !== 'og'
  const before = getPalette()
  setPalette(jj ? JJ_PALETTE : null)
  ;({ text: TEXT, muted: MUTED, faint: FAINT } = INK[jj ? 'jj' : 'travel'])
  try {
    return draw(format, starMap, features, { jj, shops })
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
    // 대표 그림: 모든 지역을 3.5점 라임색으로 (실제 방문 기록처럼 보이지 않게 한 가지 색)
    paintDots(ctx, grid, features, starMap, grid.cell, () => 3.5)
    insetLabels(ctx, grid, 13)
    drawBrand(ctx, features.length)
  } else {
    paintDots(ctx, grid, features, starMap, grid.cell)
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
  const name = `jt-map-${kind}${format}-${today().replaceAll('.', '')}.png`
  return new File([blob], name, { type: 'image/png' })
}
