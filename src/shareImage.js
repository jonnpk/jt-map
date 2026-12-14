import { buildGrid, paintDots } from './dotGrid.js'
import { rewind } from './regions.js'
import {
  BOARD,
  NONE_COLOR,
  STAR_MAX,
  STAR_VALUES,
  colorOf,
  glows,
  hpCells,
  starText,
  summarize,
} from './visitStatus.js'
import { VISIT_RATE_LABEL } from './texts.js'

// ─────────────────────────────────────────────────────────────
// 공유용 그림 만들기.
// 화면에 보이는 도트 지도를 "사진 한 장"으로 다시 그린다.
//  - feed  : 인스타 피드 (세로 4:5, 1080×1350)
//  - story : 인스타 스토리 (세로 9:16, 1080×1920)
//  - og    : 카톡 등에 링크를 붙이면 뜨는 미리보기 (가로 1200×630).
//            방문 기록과 상관없는 "대표 그림"이라 숫자 없이 지도 전체를 라임색으로 칠한다.
// ─────────────────────────────────────────────────────────────

export const SITE_URL = 'jt-map.vercel.app'
const CREDIT = '지도 데이터: 통계청 SGIS, vuski/admdongkor (CC BY 4.0)'
const FONT = 'Galmuri11'
const TEXT = '#E4EBD8'
const MUTED = 'rgba(228, 235, 216, 0.55)'
const FAINT = 'rgba(228, 235, 216, 0.32)'
const HP_CELLS = 32 // 진행 바 칸 수 (화면 Hud.jsx와 같게)
const LIME = colorOf(STAR_MAX) // 가장 밝은 라임색 (5점 색)

export const SHARE_FORMATS = {
  feed: { label: '피드 4:5', w: 1080, h: 1350 },
  story: { label: '스토리 9:16', w: 1080, h: 1920 },
  og: { label: '링크 미리보기', w: 1200, h: 630 },
}

// 판형마다 지도 자리(rect)와 점 간격(cell), 글자 위치를 정한다.
// 인스타 스토리는 위·아래 약 220px을 프로필·답장칸이 가리니까 중요한 글자는 그 안쪽에 둔다.
const LAYOUTS = {
  feed: {
    map: { rect: { x: 150, y: 120, w: 880, h: 1100 }, cell: 11, insetSize: [190, 118] },
    head: { x: 64, y: 96 },
    legend: { x: 760, y: 1050 },
    foot: { y: 1286 },
  },
  story: {
    map: { rect: { x: 70, y: 668, w: 940, h: 932 }, cell: 11, insetSize: [190, 118] },
    head: { x: 64, y: 280 },
    legend: { x: 760, y: 1440 },
    foot: { y: 1656 },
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

// "JT·MAP" 로고: 가운데 점만 라임색
function logo(ctx, x, y, size) {
  let cx = x
  cx += write(ctx, 'JT', cx, y, { size, bold: true })
  cx += write(ctx, '·', cx, y, { size, bold: true, color: LIME })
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

// 픽셀 별 (화면의 Stars.jsx와 같은 9×9 모양). fill: 0 / 0.5 / 1
const STAR_PIXELS = [
  '....#....',
  '...###...',
  '...###...',
  '#########',
  '.#######.',
  '..#####..',
  '..#####..',
  '.###.###.',
  '.##...##.',
]
function pixelStar(ctx, x0, y0, size, fill) {
  const px = Math.max(1, Math.round(size / 9)) // 칸 크기를 정수로 해야 칸 사이에 틈이 안 생긴다
  const x = Math.round(x0)
  const y = Math.round(y0)
  STAR_PIXELS.forEach((row, r) =>
    [...row].forEach((c, k) => {
      if (c !== '#') return
      ctx.fillStyle = '#2E332C'
      ctx.fillRect(x + k * px, y + r * px, px, px)
      const lit = Math.max(0, Math.min(1, fill * 9 - k)) // 이 칸을 얼마나 칠할지 (반 개 별의 가운데 칸은 절반)
      if (!lit) return
      ctx.fillStyle = LIME
      ctx.fillRect(x + k * px, y + r * px, Math.round(px * lit) || 1, px)
    }),
  )
}

function starRow(ctx, x, y, size, value) {
  for (let i = 0; i < STAR_MAX; i++) {
    pixelStar(ctx, x + i * (size + size / 4), y, size, Math.max(0, Math.min(1, value - i)))
  }
}

// 인스타용(feed / story): 로고, 큰 숫자, 진행 바, 지도, 범례, 주소
function drawStats(ctx, format, starMap, ids) {
  const L = LAYOUTS[format]
  const { w } = SHARE_FORMATS[format]
  const { total, visited, none, percent, average } = summarize(starMap, ids)
  const { x, y } = L.head

  logo(ctx, x, y, 44)
  write(ctx, 'JONN이 다녀온 대한민국', x, y + 44, { size: 22, color: MUTED })

  // 큰 숫자 "43 / 161"
  const big = format === 'story' ? 176 : 132
  const by = y + 44 + 30 + big
  const bw = write(ctx, String(visited), x - 4, by, { size: big, bold: true })
  write(ctx, ` / ${total}`, x + bw, by, { size: Math.round(big / 3), color: MUTED })

  // "정복률 27%"
  const py = by + 50
  const pw = write(ctx, `${VISIT_RATE_LABEL} `, x, py, { size: 26 })
  write(ctx, `${percent}%`, x + pw, py, { size: 26, bold: true, color: LIME })

  // 진행 바: 스토리는 가로 전체, 피드는 왼쪽 카드 폭만큼
  const barW = format === 'story' ? w - x * 2 : 340
  hpBar(ctx, x, py + 24, barW, 16, hpCells(starMap, ids, HP_CELLS))

  // 범례 (오른쪽 아래 바다 자리): 별점 색 10칸, 평균 별점, 안 가봄
  const lx = L.legend.x
  const right = w - 64
  let ly = L.legend.y
  write(ctx, '별점', lx, ly, { size: 18, color: MUTED })
  ly += 30
  const step = (right - lx - 16) / (STAR_VALUES.length - 1)
  STAR_VALUES.forEach((s, i) => dot(ctx, lx + 8 + i * step, ly - 7, 7, s))
  ly += 30
  write(ctx, '0.5', lx, ly, { size: 16, color: MUTED })
  write(ctx, '5', right, ly, { size: 16, color: MUTED, align: 'right' })
  ly += 48
  starRow(ctx, lx, ly - 18, 18, Math.round(average * 2) / 2)
  write(ctx, '평균', lx + 120, ly, { size: 22, color: MUTED })
  write(ctx, starText(average), right, ly, { size: 22, align: 'right' })
  ly += 44
  ctx.fillStyle = NONE_COLOR
  ctx.beginPath()
  ctx.arc(lx + 9, ly - 8, 9, 0, Math.PI * 2)
  ctx.fill()
  write(ctx, '안 가봄', lx + 32, ly, { size: 22 })
  write(ctx, String(none), right, ly, { size: 22, color: MUTED, align: 'right' })

  // 맨 아래: 주소, 날짜, 출처
  const fy = L.foot.y
  write(ctx, SITE_URL, x, fy, { size: 26, bold: true, color: LIME })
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
  write(ctx, SITE_URL, x, 540, { size: 26, bold: true, color: LIME })
}

// 그림 한 장을 만들어 캔버스로 돌려준다.
// starMap: 지역 id → 별점 ('og'에서는 안 씀)
export async function renderShareImage(format, starMap = new Map()) {
  const { w, h } = SHARE_FORMATS[format]
  const [features] = await Promise.all([loadFeatures(), loadFonts()])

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
    drawStats(ctx, format, starMap, features.map((f) => f.properties.id))
  }
  return canvas
}

// 만든 그림을 PNG 파일로 (파일 이름 예: jt-map-feed-20261208.png)
export async function shareImageFile(format, starMap) {
  const canvas = await renderShareImage(format, starMap)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  const name = `jt-map-${format}-${today().replaceAll('.', '')}.png`
  return new File([blob], name, { type: 'image/png' })
}
