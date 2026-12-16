// 짬뽕 모드의 JONN: 커다란 중국집 그릇 속 짬뽕 국물에 들어가 앉아 있다 (온천하듯).
// ─────────────────────────────────────────────────────────────
// 슈퍼커브 그림(riderSprite.js)과 같은 크기의 장면(가로 76칸 × 세로 50칸)에 그린다.
// 그래서 화면에서 놓이는 자리·크기는 슈퍼커브와 똑같다 (App.css 의 .rider).
// 겹치는 순서 (투명 필름을 포개는 것과 같다):
//   김 → 그릇 뒤쪽 테두리 → JONN(윗몸만) → 국물 표면 → 건더기 → 젓가락·면 → 그릇 앞면(번개무늬 띠)
// 장면은 8장, 1초에 10장 (슈퍼커브와 같다). 국물이 일렁이고, 김이 올라가고, JONN이 둥실거린다.
// ─────────────────────────────────────────────────────────────
import { PALETTE, RIDER } from './riderSprite.js'

const W = 76
const H = 50

// 그릇·국물·건더기 색
export const SOUP = {
  bowl: '#E9ECEA', // 흰 사기그릇
  bowlShade: '#B9BEBB', // 그릇 아래쪽 그늘
  bowlDark: '#7E8481', // 굽(그릇 받침) 그늘, 그릇 안쪽 벽
  pattern: '#DA1E1E', // 중국집 그릇의 빨간 번개무늬(뇌문)
  soup: '#8E1616', // 국물
  soupLight: '#C81818', // 국물 밝은 결
  oil: '#FF2A2A', // 고추기름 방울 (빛남)
  mussel: '#262A33', // 홍합 껍데기
  musselShine: '#55607A', // 홍합 껍데기 반짝
  squid: '#F2F0EC', // 오징어 링
  shrimp: '#FF7088', // 새우 (분홍빛 빨강)
  greens: '#7FB21C', // 청경채 (사이트 라임 계열)
  noodle: '#E6E0BE', // 면
  stick: '#5B4A3E', // 젓가락
  steam: ['rgba(236, 230, 232, 0.7)', 'rgba(236, 230, 232, 0.45)', 'rgba(236, 230, 232, 0.25)'],
}

// 그릇 모양 (옆에서 살짝 위로 내려다본 모습)
const CX = 38 // 그릇 가운데
const RX = 28 // 그릇 입구 반지름 (가로)
const RIM_Y = 30 // 입구 높이 (타원 가운데 줄)
const RIM_RY = 4 // 입구 타원 세로 반지름
const DEPTH = 15 // 입구에서 그릇 바닥까지
const FOOT_Y = RIM_Y + DEPTH // 굽 위치

// 번개무늬(뇌문) 한 칸: 6칸마다 되풀이. '#' = 빨강
const KEY = ['#####.', '....#.', '###.#.', '#...#.', '#####.']

// y줄에서 그릇 몸통의 반폭: 위는 넓고 아래로 갈수록 좁아지는 사발 모양
const halfWidth = (y) => {
  const t = (y - RIM_Y) / DEPTH
  return Math.round(RX * Math.sqrt(Math.max(0, 1 - t * t * 0.86)))
}

// JONN 어깨 위쪽만 쓴다 (RIDER 그림판의 0~17줄, 그 아래는 국물 속)
const JONN_ROWS = RIDER.slice(0, 18)
const JONN_DX = 9 // 그릇 안에서 왼쪽으로 조금 치우쳐 앉는다 (오른쪽은 젓가락·면 자리)
const JONN_DY = 8

// 건더기: [x, y(입구 기준), 모양]
const TOPPINGS = [
  { x: 16, y: 0, kind: 'mussel' },
  { x: 49, y: 2, kind: 'mussel' },
  { x: 24, y: 2, kind: 'squid' },
  { x: 58, y: -1, kind: 'squid' },
  { x: 33, y: 2, kind: 'shrimp' },
  { x: 13, y: -1, kind: 'greens' },
  { x: 41, y: 2, kind: 'greens' },
]

const BOB = [0, 0, 0, 1, 1, 1, 0, 0] // JONN·건더기가 국물 따라 둥실

function stampRows(set, rows, dx, dy) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] !== '.') set(x + dx, y + dy, PALETTE[row[x]])
  })
}

function topping(set, kind, x, y) {
  const S = SOUP
  if (kind === 'mussel') {
    // 길쭉한 검푸른 껍데기 (입 벌린 홍합 한 쪽)
    for (let i = 0; i < 5; i++) set(x + i, y, S.mussel)
    for (let i = 1; i < 4; i++) set(x + i, y - 1, S.mussel)
    set(x + 1, y - 1, S.musselShine)
    set(x + 2, y - 1, S.musselShine)
  } else if (kind === 'squid') {
    // 오징어 링: 가운데가 빈 고리
    for (const [a, b] of [[1, -1], [2, -1], [0, 0], [3, 0], [1, 1], [2, 1]]) set(x + a, y + b, S.squid)
  } else if (kind === 'shrimp') {
    // 동그랗게 말린 새우
    for (const [a, b] of [[1, -1], [2, -1], [3, 0], [3, 1], [2, 1], [0, 0]]) set(x + a, y + b, S.shrimp)
    set(x, y - 1, S.squid)
  } else if (kind === 'greens') {
    // 청경채 잎
    for (const [a, b] of [[0, 0], [1, 0], [2, -1], [3, -1], [1, -1]]) set(x + a, y + b, S.greens)
  }
}

// f번째 장면: 칸 번호 → 색
export function makeSoupScene(f, frames = 8) {
  const cells = new Map()
  const set = (x, y, c) => {
    if (x >= 0 && x < W && y >= 0 && y < H) cells.set(y * W + x, c)
  }
  const bob = BOB[f % frames]

  // 1) 김: 국물 위에서 세 줄기가 피어올라 흔들리며 옅어진다
  for (const [sx, phase] of [
    [16, 0],
    [24, 5],
    [56, 2],
    [62, 7],
  ]) {
    for (let k = 0; k < 3; k++) {
      const age = (f + phase + k * 3) % 8 // 0(막 나옴) ~ 7(사라짐). 8장마다 한 바퀴라 끊김 없이 이어진다
      const y = RIM_Y - 5 - age * 2
      const x = sx + Math.round(Math.sin(age * 0.9 + sx) * 1.5)
      const c = SOUP.steam[Math.min(2, Math.floor(age / 3))]
      set(x, y, c)
      set(x, y - 1, c)
      if (age > 2) set(x + (age % 2 ? 1 : -1), y - 2, c)
    }
  }

  // 2) 그릇 뒤쪽 테두리 (입구 타원의 윗반쪽) + 안쪽 벽
  for (let x = CX - RX; x <= CX + RX; x++) {
    const t = (x - CX) / RX
    const yTop = Math.round(RIM_Y - RIM_RY * Math.sqrt(Math.max(0, 1 - t * t)))
    set(x, yTop, SOUP.bowl)
    for (let y = yTop + 1; y < RIM_Y; y++) set(x, y, SOUP.bowlDark)
  }

  // 3) JONN (어깨 위). 국물에 잠긴 아래쪽은 다음 단계에서 국물이 덮는다
  stampRows(set, JONN_ROWS, JONN_DX, JONN_DY + bob)
  // 원래 그림의 앞으로 뻗은 팔(핸들 잡던 손)은 지우고, 젓가락 든 팔로 다시 그린다
  for (let y = 13; y <= 17; y++) for (let x = 36; x <= 41; x++) cells.delete((y + JONN_DY + bob) * W + x + JONN_DX)

  // 4) 국물 표면 (입구 타원 안쪽 아래 반 + 가운데 줄)
  const wave = f % 4
  for (let x = CX - RX + 1; x <= CX + RX - 1; x++) {
    const t = (x - CX) / RX
    const span = Math.sqrt(Math.max(0, 1 - t * t))
    const yTop = Math.round(RIM_Y - (RIM_RY - 1) * span)
    const yBot = Math.round(RIM_Y + (RIM_RY - 1) * span)
    for (let y = yTop; y <= yBot; y++) {
      // 국물 결: 줄마다 밝은 점이 옆으로 흘러간다 (일렁임)
      const ripple = (x + y * 3 + wave * 2) % 9 === 0
      set(x, y, ripple ? SOUP.soupLight : SOUP.soup)
    }
  }
  // 고추기름 방울 (반짝)
  for (const [x, y] of [
    [20, 30],
    [29, 31],
    [55, 29],
    [46, 31],
  ])
    set(x + (wave < 2 ? 0 : 1), y, SOUP.oil)

  // 5) 건더기 (국물 따라 둥실)
  TOPPINGS.forEach((tp, i) => topping(set, tp.kind, tp.x, RIM_Y + tp.y + (i % 2 ? bob : BOB[(f + 4) % frames])))

  // 6) 젓가락 든 팔 + 면치기: 팔을 들어 올렸다 내렸다 하고, 면이 국물까지 늘어진다
  const lift = [0, 1, 2, 3, 3, 2, 1, 0][f % frames]
  const hx = JONN_DX + 39
  const hy = JONN_DY + 14 + bob - lift
  // 팔(재킷 소매)과 손
  for (let x = JONN_DX + 34; x < hx; x++) set(x, hy + 1, PALETTE.G)
  for (let x = JONN_DX + 34; x < hx - 1; x++) set(x, hy + 2, PALETTE.g)
  set(hx, hy + 1, PALETTE.F)
  set(hx + 1, hy + 1, PALETTE.F)
  set(hx, hy + 2, PALETTE.f)
  // 젓가락 두 짝: 손에서 오른쪽 위로
  for (let i = 0; i < 9; i++) {
    set(hx + 1 + i, hy - Math.floor(i / 2), SOUP.stick)
    set(hx + 2 + i, hy + 1 - Math.floor(i / 2), SOUP.stick)
  }
  // 면: 젓가락 끝에서 국물까지 구불구불 늘어진다
  const tipX = hx + 9
  const tipY = hy - 3
  for (const s of [0, 2]) {
    for (let y = tipY + 1; y <= RIM_Y + 1; y++) {
      const sway = (y + f) % 4 < 2 ? 0 : 1 // 두 가닥이 같이 흔들린다
      set(tipX - 1 + s + sway, y, SOUP.noodle)
    }
  }

  // 7) 그릇 앞면: 입구 아래 반쪽 테두리 + 몸통 + 번개무늬 띠 + 굽
  for (let x = CX - RX; x <= CX + RX; x++) {
    const t = (x - CX) / RX
    set(x, Math.round(RIM_Y + RIM_RY * Math.sqrt(Math.max(0, 1 - t * t))), SOUP.bowl)
  }
  for (let y = RIM_Y + 1; y <= FOOT_Y; y++) {
    const hw = halfWidth(y)
    // 앞 테두리 타원보다 아래쪽만 몸통을 칠한다
    for (let x = CX - hw; x <= CX + hw; x++) {
      const u = (x - CX) / RX
      const rimBelow = RIM_Y + RIM_RY * Math.sqrt(Math.max(0, 1 - u * u))
      if (y <= rimBelow) continue
      let c = y > FOOT_Y - 6 || x > CX + hw - 3 ? SOUP.bowlShade : SOUP.bowl
      if (x === CX - hw || x === CX + hw) c = SOUP.bowlShade
      // 번개무늬 띠: 위아래 빨간 선 + 사이에 되풀이 무늬
      // 띠는 입구 테두리 곡선을 따라 휘어진다 (그릇이 둥글어 보이게)
      const by = y - Math.round(rimBelow) - 1
      // 양 끝(|u| > 0.9)은 둥글게 돌아가는 면이라 무늬 없이 그릇색
      const inBand = Math.abs(u) <= 0.9
      if (inBand && (by === 0 || by === 6)) c = SOUP.pattern
      else if (inBand && by >= 1 && by <= 5) {
        const k = KEY[by - 1][((x - CX + 60) % 6 + 6) % 6]
        if (k === '#') c = SOUP.pattern
      }
      set(x, y, c)
    }
  }
  // 굽 (받침)
  for (let y = FOOT_Y + 1; y <= FOOT_Y + 2; y++)
    for (let x = CX - 10; x <= CX + 10; x++) set(x, y, y === FOOT_Y + 2 ? SOUP.bowlDark : SOUP.bowlShade)
  // 바닥 그림자 줄 (슈퍼커브 도로 점선 자리)
  for (let x = CX - 16; x <= CX + 16; x += 2) set(x, FOOT_Y + 4, '#2B2426')

  return cells
}

// JONN을 누르면 뜨는 말풍선 (짬뽕 모드)
export const SLURPS = [
  '후루룩!',
  '캬~',
  '불맛 미쳤다',
  '국물까지 원샷!',
  '이걸 제가 누려도 될까요?',
  '짬뽕 수혈',
  '먹고 죽자',
]
