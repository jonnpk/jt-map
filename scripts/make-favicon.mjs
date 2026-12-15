// 파비콘(브라우저 탭·북마크·휴대폰 홈 화면 아이콘)을 만드는 스크립트.
// 사이트 지도처럼 "동그란 점"으로 그린다. 색은 네온 라임 (src/visitStatus.js와 같은 값).
//
// 쓰는 법 (디자인을 바꿀 때만 필요):
//   node scripts/make-favicon.mjs            → 기본 시안(jtBold: 굵은 JT 글자, 지금 사이트에 쓰는 것)
//   node scripts/make-favicon.mjs koreaBold  → 굵은 한반도 / pinBold → 굵은 핀
//   node scripts/make-favicon.mjs korea      → 도트 한반도 (16칸, 탭에선 덩어리로 보여서 안 씀)
//   pin, jt → 처음 시안 (13칸)
// 만들어지는 파일 (public/ 안):
//   favicon.svg          요즘 브라우저 탭 (선명하게 어떤 크기든)
//   favicon.ico          옛날 브라우저·검색 결과용 (16·32·48px 그림 묶음)
//   apple-touch-icon.png 아이폰 "홈 화면에 추가" (180px)
//   icon-192.png, icon-512.png  안드로이드 홈 화면 (site.webmanifest가 가리킴)
// PNG를 그리려면 Playwright(브라우저 자동 조종 도구)가 있어야 한다:  npm i -D playwright && npx playwright install chromium
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(path.join(ROOT, 'package.json'))
const d3 = require('d3')

const BG = '#050605' // 배경
const SEA = '#0E100E' // 바다 점
const NONE = '#262A25' // 안 가봄
const LOW = '#527018'
const MID = '#7FB21C'
const HIGH = '#C8FF00' // 형광 라임 (빛번짐)

// ── 점 목록 → SVG ─────────────────────────────────────────────
// 64×64 그림 위에 n×n 격자를 깔고, 칸마다 동그란 점을 찍는다 (사이트 지도와 같은 원리).
// rounded: 탭 아이콘은 모서리를 둥글게, 휴대폰 홈 화면 아이콘은 꽉 찬 네모 (휴대폰이 알아서 깎는다)
// 시안마다: pad 가장자리 여백, sea 바다 점을 깔지, r 점 크기(칸 대비), glow 빛번짐 세기
function toSvg(dots, n, { rounded = true, pad = 4, sea = true, r = 0.42, glow = 1.6 } = {}) {
  const pitch = (64 - pad * 2) / n
  const at = (v) => (pad + (v + 0.5) * pitch).toFixed(2)
  const dot = (d, rr, c = d.c) => `<circle cx="${at(d.x)}" cy="${at(d.y)}" r="${(pitch * rr).toFixed(2)}" fill="${c}"/>`
  const taken = new Set(dots.map((d) => `${d.x},${d.y}`))
  const seaDots = []
  if (sea) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!taken.has(`${x},${y}`)) seaDots.push(dot({ x, y }, 0.3, SEA))
  const glows = glow ? dots.filter((d) => d.c === HIGH).map((d) => dot(d, 0.5)) : []
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
    glows.length ? `<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${glow}"/></filter></defs>` : '',
    `<rect width="64" height="64"${rounded ? ' rx="14"' : ''} fill="${BG}"/>`,
    seaDots.join(''),
    glows.length ? `<g filter="url(#glow)" opacity="0.85">${glows.join('')}</g>` : '',
    dots.map((d) => dot(d, d.r ?? r)).join(''),
    '</svg>',
  ].join('')
}

// 글자 그림('#' = 점) → 점 목록
function fromRows(rows, color, ox, oy) {
  const dots = []
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && dots.push({ x: x + ox, y: y + oy, c: color })))
  return dots
}

// ── 시안 1: 도트 한반도 (기본) ────────────────────────────────
// 지도 파일을 16×16 격자에 얹고, 칸의 절반 이상이 땅이면 점을 찍는다. 울릉도는 너무 작아서 뺐다.
function korea(n = 16, { th = 8, names = ['울릉군'] } = {}) {
  const geo = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'korea-sigun.json'), 'utf8'))
  // 사이트(src/regions.js의 rewind)처럼 꼭짓점 순서를 d3가 원하는 쪽으로 뒤집는다
  const flip = (poly) => poly.map((ring) => [...ring].reverse())
  const feats = geo.features
    .filter((f) => !names.includes(f.properties.name))
    .map((f) => {
      const g = f.geometry
      return { ...f, geometry: { ...g, coordinates: g.type === 'Polygon' ? flip(g.coordinates) : g.coordinates.map(flip) } }
    })
  const proj = d3.geoMercator().fitExtent([[0.3, 0.2], [n - 0.3, n - 0.2]], { type: 'FeatureCollection', features: feats })
  const rings = feats.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
  const polys = rings.map((poly) => poly.map((ring) => ring.map((p) => proj(p))))
  const land = (pt) => polys.some((poly) => poly.reduce((inside, ring) => (d3.polygonContains(ring, pt) ? !inside : inside), false))

  const dots = []
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let hit = 0
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) if (land([x + (sx + 0.5) / 4, y + (sy + 0.5) / 4])) hit++
      if (hit >= th) dots.push({ x, y, c: HIGH })
    }
  // 가로 가운데로
  const xs = dots.map((d) => d.x)
  const shift = Math.floor((n - 1 - Math.max(...xs) - Math.min(...xs)) / 2)
  return { n, dots: dots.map((d) => ({ ...d, x: d.x + shift })) }
}

// ── 시안 2: 도트 지도 핀 ──────────────────────────────────────
function pin() {
  const dots = fromRows(
    [
      '...###...',
      '.#######.',
      '.##...##.',
      '##.....##',
      '##.....##',
      '##.....##',
      '.##...##.',
      '.#######.',
      '..#####..',
      '...###...',
      '....#....',
    ],
    HIGH,
    2,
    1,
  )
  dots.push({ x: 6, y: 5, c: HIGH, r: 0.55 }) // 가운데 점 하나 = "여기 가봄"
  return { n: 13, dots }
}

// ── 시안 3: JT 도트 글자 + 별점 단계 줄 ──────────────────────
function jt() {
  const dots = fromRows(
    [
      '#####.#####',
      '...#....#..',
      '...#....#..',
      '...#....#..',
      '#..#....#..',
      '.##.....#..',
    ],
    HIGH,
    1,
    2,
  )
  // 아래 줄: 안 가봄 → 형광 라임 (사이트 범례처럼)
  ;[NONE, LOW, LOW, MID, MID, MID, HIGH, HIGH, HIGH, HIGH, HIGH].forEach((c, i) => dots.push({ x: 1 + i, y: 10, c }))
  return { n: 13, dots }
}

// ── 굵은 시안들: 16px 탭에서도 알아보게, 칸을 확 줄이고 점을 크게 ──
// 바다 점은 빼고(작으면 지저분), 점끼리 거의 닿을 만큼 크게, 빛번짐은 약하게.
const BOLD = { pad: 5, sea: false, r: 0.47, glow: 1 }

// 굵은 핀: 7×8칸, 동그란 고리 + 아래 뾰족
function pinBold() {
  const dots = fromRows(['..###..', '.#####.', '##...##', '##...##', '##...##', '.##.##.', '..###..', '...#...'], HIGH, 0.5, 0)
  return { n: 8, dots, style: BOLD }
}

// 굵은 한반도: 7×9칸에 손으로 그린 모양 (비스듬한 휴전선, 서해 태안 반도, 동해안 포항, 남해, 제주)
function koreaBold() {
  const dots = fromRows(
    ['....##.', '..####.', '.#####.', '######.', '.######', '.#####.', '#####..', '.......', '.#.....'],
    HIGH,
    0,
    0,
  )
  return { n: 9, dots: dots.map((d) => ({ ...d, x: d.x + 1 })), style: BOLD }
}

// 굵은 JT: 3×5 도트 글자 두 개
function jtBold() {
  const dots = fromRows(['###.###', '..#..#.', '..#..#.', '#.#..#.', '.#...#.'], HIGH, 0, 1)
  return { n: 7, dots, style: BOLD }
}

export const DESIGNS = { korea, pin, jt, pinBold, koreaBold, jtBold }
export const svgFor = (name, opts) => {
  const { n, dots, style } = DESIGNS[name]()
  return toSvg(dots, n, { ...style, ...opts })
}

// ── PNG·ICO 만들기 ────────────────────────────────────────────
// .ico = PNG 여러 장을 한 파일에 묶은 것 (머리글 + 그림 목록 + 그림들)
function toIco(pngs) {
  const head = Buffer.alloc(6 + pngs.length * 16)
  head.writeUInt16LE(0, 0)
  head.writeUInt16LE(1, 2) // 1 = 아이콘
  head.writeUInt16LE(pngs.length, 4)
  let offset = head.length
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + i * 16
    head.writeUInt8(size % 256, e)
    head.writeUInt8(size % 256, e + 1)
    head.writeUInt16LE(1, e + 4) // 색 면
    head.writeUInt16LE(32, e + 6) // 색 깊이
    head.writeUInt32LE(data.length, e + 8)
    head.writeUInt32LE(offset, e + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...pngs.map((p) => p.data)])
}

async function main() {
  const name = process.argv[2] || 'jtBold'
  if (!DESIGNS[name]) throw new Error(`시안 이름은 ${Object.keys(DESIGNS).join(' / ')} 중 하나`)
  const pub = path.join(ROOT, 'public')
  const tabSvg = svgFor(name)
  const homeSvg = svgFor(name, { rounded: false })
  fs.writeFileSync(path.join(pub, 'favicon.svg'), tabSvg + '\n')

  const { chromium } = require('playwright')
  const browser = await chromium.launch()
  const page = await browser.newPage()
  const png = async (svg, size) => {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<style>*{margin:0}body{background:transparent}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${size}" height="${size}">`)
    return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
  }
  const ico = []
  for (const size of [16, 32, 48]) ico.push({ size, data: await png(tabSvg, size) })
  fs.writeFileSync(path.join(pub, 'favicon.ico'), toIco(ico))
  fs.writeFileSync(path.join(pub, 'apple-touch-icon.png'), await png(homeSvg, 180))
  fs.writeFileSync(path.join(pub, 'icon-192.png'), await png(homeSvg, 192))
  fs.writeFileSync(path.join(pub, 'icon-512.png'), await png(homeSvg, 512))
  await browser.close()
  console.log(`저장 (${name}): public/favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
