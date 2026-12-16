import { useEffect, useRef, useState } from 'react'
import { BIKE, LUGGAGE, MUFFLER, PALETTE, RIDER, SPRITE_H, SPRITE_W, WHEELS, WHEEL_R } from './riderSprite.js'
import { NONE_COLOR, STAR_COLORS } from './visitStatus.js'
import { SLURPS, SOUP, makeSoupScene } from './soupScene.js'

// ─────────────────────────────────────────────────────────────
// 슈퍼커브를 타고 달리는 JONN (반복 애니메이션)
// 그림은 src/riderSprite.js 에 "글자 하나 = 점 하나"로 그려져 있고,
// 여기서는 그 그림을 한 장면(프레임)씩 조금씩 바꿔 가며 캔버스에 찍는다. 플립북(손으로 넘기는 만화책)과 같다.
//   - 바퀴살이 돌아가고, 엔진 진동처럼 차체와 JONN이 1칸씩 들썩인다 (JONN은 한 박자 늦게)
//   - 머리카락·짐끈 끝이 바람에 날리고, 머플러에서 연기가 뒤로 흘러간다
//   - 발밑 도로 점선과 뒤쪽 바람 줄이 왼쪽으로 흘러가서, 제자리에 있어도 달리는 것처럼 보인다
// 화면의 크기는 CSS(.rider 의 width)가 정하고, 점 크기는 그 폭에 맞춰 저절로 계산된다.
// ─────────────────────────────────────────────────────────────

const TRAIL = 16 // 바이크 뒤쪽 여백 칸 (연기·바람 줄이 지나가는 자리)
export const SCENE_W = TRAIL + SPRITE_W // 장면 가로 칸 수
export const SCENE_H = SPRITE_H // 장면 세로 칸 수
const ROAD_Y = SPRITE_H - 1 // 도로 점선 줄 (타이어 바로 아래)

const FRAMES = 8 // 한 바퀴(반복 한 번)에 장면 8장
const FPS = 10 // 1초에 장면 10장: 도트 게임처럼 살짝 뚝뚝 끊기는 맛
const BOOST_FPS = 28 // 이스터에그: JONN을 누르면 잠깐 이만큼 빨리 달린다
const BOOST_MS = 1400 // 빨리 달리는 시간
const BUBBLE_MS = 1800 // 말풍선이 떠 있는 시간
// 누를 때마다 차례대로 바뀌는 말풍선
const HONKS = [
  '빵빵!',
  '부릉부릉~',
  '다음 여정은 어디로?',
  '꽉 잡아!',
  '바람 좋다~',
  '기름 만땅!',
  '같이 갈래?',
  '보리야 달려~!',
  '무한으로 즐겨보겠습니다',
]

// 차체가 들썩이는 높이 (프레임마다, 칸). JONN은 이 값을 한 프레임 늦게 따라간다.
const BOB = [0, 0, 1, 1, 0, 0, 1, 1]

const ROAD_COLOR = NONE_COLOR
const WIND_COLOR = STAR_COLORS[0.5]
const SMOKE_COLORS = ['#6E746D', '#4A4F48', '#2E322C', '#1C1F1B']

// 그림판(글자 줄 목록)을 장면 위에 찍는다
function stamp(scene, rows, dx, dy) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (ch !== '.') scene.set(x + dx, y + dy, PALETTE[ch])
    }
  })
}

// 바퀴: 타이어 + 테 + 바퀴살 5개. angle만큼 돌려서 그린다.
function wheel(scene, cx, cy, angle) {
  const R = WHEEL_R
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y)
      let c = null
      if (d <= R + 0.4 && d > R - 1.6) c = y < -5 && x < 2 && x > -6 ? PALETTE.t : PALETTE.T
      else if (d <= R - 1.6 && d > R - 2.7) c = PALETTE.R
      else if (d <= 1.2) c = PALETTE.C
      if (c) scene.set(cx + x, cy + y, c)
    }
  }
  for (let k = 0; k < 5; k++) {
    const a = angle + (k * Math.PI * 2) / 5
    for (let r = 1.6; r <= R - 2.7; r += 0.3) {
      scene.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), PALETTE.r)
    }
  }
}

// f번째 장면을 만든다: 칸 번호 → 색
function makeScene(f) {
  const cells = new Map()
  const scene = {
    set(x, y, color) {
      if (x >= 0 && x < SCENE_W && y >= 0 && y < SCENE_H) cells.set(y * SCENE_W + x, color)
    },
  }

  // 도로 점선: 2칸 칠하고 2칸 비우기, 프레임마다 2칸씩 왼쪽으로
  for (let x = 0; x < SCENE_W; x++) if ((x + f * 2) % 4 < 2) scene.set(x, ROAD_Y, ROAD_COLOR)

  // 바람 줄: 바이크 뒤쪽에서 4칸씩 왼쪽으로 흘러간다
  for (const [y, start] of [
    [13, 0],
    [24, 14],
    [34, 6],
  ]) {
    const head = TRAIL + 2 - ((f * 4 + start) % 32)
    for (let i = 0; i < 4; i++) scene.set(head + i, y, WIND_COLOR)
  }

  // 배기 연기: 두 덩이가 번갈아 머플러에서 나와 뒤로 흩어진다
  for (const k of [0, 4]) {
    const age = (f + k) % FRAMES
    const x = TRAIL + MUFFLER.x - 2 - age * 2
    const y = MUFFLER.y - Math.floor(age / 3)
    const c = SMOKE_COLORS[Math.min(3, Math.floor(age / 2))]
    scene.set(x, y, c)
    if (age >= 2 && age < 6) scene.set(x - 1, y, c)
  }

  // 바퀴 (땅에 붙어 있어서 들썩이지 않는다). 프레임 8장 동안 바퀴살 한 칸(72°)만큼 돈다.
  const angle = (f * (Math.PI * 2)) / 5 / FRAMES
  for (const w of WHEELS) wheel(scene, TRAIL + w.x, w.y, angle)

  const bob = BOB[f]
  const riderBob = BOB[(f + FRAMES - 1) % FRAMES]
  stamp(scene, BIKE, TRAIL, bob)
  stamp(scene, LUGGAGE, TRAIL, bob)
  // 짐끈 끝이 펄럭인다
  scene.set(TRAIL + 2, 22 + bob, PALETTE.Y)
  scene.set(TRAIL + 1, (f % 4 < 2 ? 23 : 22) + bob, PALETTE.Y)

  stamp(scene, RIDER, TRAIL, riderBob)
  // 뒷머리 끝이 바람에 날린다
  if (f % 4 >= 2) scene.set(TRAIL + 21, 12 + riderBob, PALETTE.A)
  else scene.set(TRAIL + 21, 11 + riderBob, PALETTE.A)

  return cells
}

// 장면은 8장뿐이라 처음에 한 번 만들어 두고 돌려 쓴다.
// variant: 'bike' = 슈퍼커브 / 'soup' = 짬뽕 모드 (짬뽕 국물 속 JONN, src/soupScene.js)
const SCENES = {}
const MAKERS = { bike: makeScene, soup: (f) => makeSoupScene(f, FRAMES) }
const scenes = (variant) => (SCENES[variant] ??= Array.from({ length: FRAMES }, (_, f) => MAKERS[variant](f)))
// 빛번짐을 주는 점: 전조등(슈퍼커브), 고추기름 방울(짬뽕)
const GLOW = { [PALETTE.X]: 'rgba(220, 255, 120, 0.9)', [SOUP.oil]: 'rgba(255, 42, 42, 0.9)' }

// 장면 한 장을 캔버스에 그린다. cell = 한 칸의 크기(캔버스 픽셀).
// shape: 'round' = 사이트 지도처럼 동그란 점 / 'square' = 네모 픽셀
export function drawRiderFrame(ctx, f, cell, shape = 'round', variant = 'bike') {
  ctx.clearRect(0, 0, SCENE_W * cell, SCENE_H * cell)
  const r = cell * 0.46
  for (const [i, color] of scenes(variant)[f % FRAMES]) {
    const x = (i % SCENE_W) * cell
    const y = Math.floor(i / SCENE_W) * cell
    ctx.fillStyle = color
    // 전조등만 빛번짐 (별점 5점 지역처럼)
    ctx.shadowColor = GLOW[color] ?? 'transparent'
    ctx.shadowBlur = GLOW[color] ? cell * 2 : 0
    if (shape === 'square') {
      ctx.fillRect(x, y, cell, cell)
    } else {
      ctx.beginPath()
      ctx.arc(x + cell / 2, y + cell / 2, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.shadowBlur = 0
}

// 이스터에그: JONN을 누르면(탭하면) 경적 말풍선이 뜨고 잠깐 빨리 달린다.
export default function Rider({ shape = 'round', className = '', variant = 'bike' }) {
  const lines = variant === 'soup' ? SLURPS : HONKS
  const ref = useRef(null)
  const boostUntil = useRef(0) // 이 시각까지 빨리 달린다
  const [honk, setHonk] = useState(null) // { text, n } — n이 바뀌면 말풍선이 새로 튀어나온다
  const honkCount = useRef(0)
  const honkTimer = useRef(0)

  useEffect(() => () => clearTimeout(honkTimer.current), [])

  function onHonk() {
    const n = honkCount.current++
    setHonk({ text: lines[n % lines.length], n })
    clearTimeout(honkTimer.current)
    honkTimer.current = setTimeout(() => setHonk(null), BUBBLE_MS)
    boostUntil.current = performance.now() + BOOST_MS
  }

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let frame = 0
    let cell = 0
    let raf = 0
    let last = 0

    // "움직임 줄이기"를 켠 사람에게는 멈춘 그림 한 장만 보여준다
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // CSS가 정한 폭에 맞춰 캔버스의 실제 픽셀 수를 정한다 (레티나 화면에서도 또렷하게)
    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      cell = Math.max(1, Math.round((canvas.clientWidth * dpr) / SCENE_W))
      canvas.width = SCENE_W * cell
      canvas.height = SCENE_H * cell
      drawRiderFrame(ctx, frame, cell, shape, variant)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    const tick = (t) => {
      raf = requestAnimationFrame(tick)
      const fps = t < boostUntil.current ? BOOST_FPS : FPS
      if (t - last < 1000 / fps) return
      last = t
      frame = (frame + 1) % FRAMES
      drawRiderFrame(ctx, frame, cell, shape, variant)
    }
    if (!still) raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [shape, variant])

  return (
    <button
      type="button"
      className={`rider ${honk ? 'is-honking' : ''} ${className}`}
      onClick={onHonk}
      aria-label={variant === 'soup' ? '짬뽕 먹는 JONN 누르기' : 'JONN에게 경적 울리기'}
    >
      <canvas ref={ref} aria-hidden="true" />
      {honk && (
        <span key={honk.n} className="rider-bubble" role="status">
          {honk.text}
        </span>
      )}
    </button>
  )
}
