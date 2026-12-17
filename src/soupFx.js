// 짬뽕 모드 지도 효과 (src/KoreaMap.jsx 의 효과 캔버스에 그린다)
// ─────────────────────────────────────────────────────────────
// 지도 바탕(점 수만 개)은 그대로 두고, 그 위의 투명한 필름 한 장에만 움직이는 것들을 그린다.
// 필름만 1초에 12번 지웠다 다시 그리니까, 지도 전체를 다시 찍는 것보다 훨씬 가볍다.
//   1) 바다 = 국물: 바다 점 위로 밝은 물결이 비스듬히 흘러가고, 고추기름 방울이 가끔 반짝인다
//   2) 건더기: 빈 바다에 홍합·오징어 링·새우·청경채가 둥둥 떠다닌다
//      (지도 땅·떠 있는 카드·범례·캐릭터는 가리지 않는다. 개수는 TOPPING_COUNT)
//   3) 김 나는 맛집: 그릇 3개인 지역(STEAM_FROM 이상) 위로 도트 김이 피어오른다
//   4) 국물 붓기: 모드를 바꾸는 순간, 국물이 화면 아래에서 차오르며 새 지도를 드러낸다
//      (짬뽕 → 여행은 반대로 국물이 빠지며 라임 지도가 드러난다)
// ─────────────────────────────────────────────────────────────

export const STEAM_FROM = 3 // 그릇 3개(가장 높은 단계)인 지역에서 김이 난다 (2026-12-16 별 4.5 → 그릇 3)
const FPS = 12
const POUR_MS = 900 // 국물이 화면 끝까지 차오르는 시간
// 건더기 개수 (2026-12-17 JONN "조금만 더": PC 7 → 11, 휴대폰 4 → 6. 빈 바다가 모자라면 들어가는 만큼만)
const TOPPING_COUNT = { pc: 11, mobile: 6 }

export const FX_COLORS = {
  ripple: '#5C1614', // 바다 물결 (국물 밝은 결)
  oil: '#EC2424', // 고추기름 방울
  surface: '#C81818', // 붓는 국물의 표면 줄
  surfaceHi: '#FF2A2A',
  steam: ['rgba(236, 230, 232, 0.75)', 'rgba(236, 230, 232, 0.5)', 'rgba(236, 230, 232, 0.28)'],
  mussel: '#2E3340',
  musselShine: '#5D6884',
  squid: '#E8E4E0',
  shrimp: '#FF7088',
  greens: '#7FB21C',
}

// 건더기 모양 (칸 단위, [x, y, 색 이름])
const TOPPINGS = {
  mussel: [[0, 0, 'mussel'], [1, 0, 'mussel'], [2, 0, 'mussel'], [3, 0, 'mussel'], [1, -1, 'musselShine'], [2, -1, 'mussel']],
  squid: [[1, -1, 'squid'], [2, -1, 'squid'], [0, 0, 'squid'], [3, 0, 'squid'], [1, 1, 'squid'], [2, 1, 'squid']],
  shrimp: [[1, -1, 'shrimp'], [2, -1, 'shrimp'], [3, 0, 'shrimp'], [2, 1, 'shrimp'], [0, 0, 'shrimp'], [0, -1, 'squid']],
  greens: [[0, 0, 'greens'], [1, 0, 'greens'], [1, -1, 'greens'], [2, -1, 'greens'], [3, -2, 'greens']],
}
const KINDS = ['mussel', 'squid', 'shrimp', 'greens', 'mussel', 'squid']

// 결정적인 난수 (화면을 다시 그려도 건더기 자리가 매번 바뀌지 않게)
function rng(seed) {
  let s = seed % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

// 빈 바다 중 땅에서 충분히 떨어진 칸을 골라 건더기 자리를 정한다
// - avoid: 지도 위에 떠 있는 카드·범례·캐릭터 자리 (화면 좌표 상자들, KoreaMap.jsx 가 잰다)
function pickToppingSpots(grid, count, avoid = []) {
  const { cols, rows, owner, rect, cell } = grid
  const pad = 4 // 땅에서 이만큼(칸) 떨어진 곳만
  const r0 = Math.max(pad, Math.floor(rect.y / cell))
  const r1 = Math.min(rows - pad, Math.floor((rect.y + rect.h) / cell))
  const c0 = Math.max(pad, Math.floor(rect.x / cell) - 4)
  const c1 = Math.min(cols - pad, Math.floor((rect.x + rect.w) / cell) + 4)
  const clear = (c, r) => {
    for (let y = r - pad; y <= r + pad; y++)
      for (let x = c - pad; x <= c + pad + 3; x++) if (owner[y * cols + x] >= 0) return false
    return true
  }
  // 울릉도 상자·서울 상자(짬뽕 모드) 근처는 피한다
  const boxes = [grid.inset, grid.seoul].filter(Boolean)
  const inInset = (c, r) => {
    const x = c * cell
    const y = r * cell
    return boxes.some((b) => x > b.x - 30 && x < b.x + b.w + 10 && y > b.y - 20 && y < b.y + b.h + 20)
  }
  // 건더기 한 개가 흔들리며 차지하는 자리(가로 약 8칸·세로 약 6칸)가 떠 있는 상자와 겹치면 피한다
  const underCard = (c, r) => {
    const x0 = (c - 2) * cell
    const x1 = (c + 6) * cell
    const y0 = (r - 3) * cell
    const y1 = (r + 3) * cell
    return avoid.some((b) => x1 > b.x - 6 && x0 < b.x + b.w + 6 && y1 > b.y - 6 && y0 < b.y + b.h + 6)
  }
  const rand = rng(cols * 31 + rows)
  const spots = []
  for (let tries = 0; tries < 600 && spots.length < count; tries++) {
    const c = c0 + Math.floor(rand() * (c1 - c0))
    const r = r0 + Math.floor(rand() * (r1 - r0))
    if (!clear(c, r) || inInset(c, r) || underCard(c, r)) continue
    if (spots.some((s) => Math.abs(s.c - c) < 10 && Math.abs(s.r - r) < 8)) continue
    spots.push({ c, r, kind: KINDS[spots.length % KINDS.length], phase: rand() * 6 })
  }
  return spots
}

// 김이 나는 자리: 점수 높은 지역의 맨 윗줄 가운데
function steamSpots(grid, hotIndexes) {
  const { cols, cellsOf } = grid
  return hotIndexes
    .map((i) => {
      const cells = cellsOf[i]
      if (!cells.length) return null
      let top = Infinity
      let sum = 0
      for (const k of cells) {
        top = Math.min(top, Math.floor(k / cols))
        sum += k % cols
      }
      return { c: Math.round(sum / cells.length), r: top }
    })
    .filter(Boolean)
}

// 국물 바다 한 장면 그리기 도구: 장면 번호 f를 주면 물결·건더기·김을 그 순간 모습으로 그린다.
// 화면 효과(startSoupFx)와 공유 그림·영상(src/shareImage.js)이 같이 쓴다.
// - hot: 김이 날 지역 번호들 / avoid: 건더기가 피할 화면 상자들
export function soupPainter(grid, { hot = [], avoid = [] } = {}) {
  const { cell, cols, owner } = grid
  const sea = []
  for (let k = 0; k < owner.length; k++) if (owner[k] < 0) sea.push(k)
  const spots = pickToppingSpots(grid, grid.mobile ? TOPPING_COUNT.mobile : TOPPING_COUNT.pc, avoid)
  const steams = steamSpots(grid, hot)

  const dot = (p, c, r, radius) => {
    const x = (c + 0.5) * cell
    const y = (r + 0.5) * cell
    p.moveTo(x + radius, y)
    p.arc(x, y, radius, 0, Math.PI * 2)
  }

  return function drawSoup(ctx, f) {
    // 1) 바다 물결: 비스듬한 띠 모양으로 밝은 점이 흘러간다
    const ripple = new Path2D()
    const oil = new Path2D()
    for (const k of sea) {
      const c = k % cols
      const r = (k / cols) | 0
      const v = Math.sin(c * 0.35 + r * 0.55 - f * 0.45) + Math.sin(c * 0.12 - r * 0.2 + f * 0.2)
      if (v > 1.55) dot(ripple, c, r, cell * 0.24)
      // 고추기름 방울: 칸마다 정해진 박자에 잠깐 반짝
      else if ((c * 7 + r * 13) % 211 === f % 211) dot(oil, c, r, cell * 0.26)
    }
    ctx.fillStyle = FX_COLORS.ripple
    ctx.fill(ripple)
    ctx.fillStyle = FX_COLORS.oil
    ctx.fill(oil)

    // 2) 건더기: 제자리에서 천천히 둥실둥실 (좌우로 흔들리고 위아래로 까딱)
    for (const s of spots) {
      const dx = Math.round(Math.sin(f * 0.12 + s.phase) * 1.5)
      const dy = Math.round(Math.sin(f * 0.25 + s.phase * 2))
      for (const [x, y, color] of TOPPINGS[s.kind]) {
        const p = new Path2D()
        dot(p, s.c + x + dx, s.r + y + dy, cell * 0.38)
        ctx.fillStyle = FX_COLORS[color]
        ctx.fill(p)
      }
    }

    // 3) 김: 지역마다 두 줄기, 피어올라 흔들리며 옅어진다
    for (const s of steams) {
      for (const [ox, phase] of [
        [-1, 0],
        [1, 5],
      ]) {
        for (let n = 0; n < 2; n++) {
          const age = (f + phase + n * 5) % 10 // 0 ~ 9
          const r = s.r - 1 - age
          const c = s.c + ox + Math.round(Math.sin(age * 0.8 + ox) * 1.2)
          const color = FX_COLORS.steam[Math.min(2, Math.floor(age / 4))]
          const p = new Path2D()
          dot(p, c, r, cell * 0.3)
          if (age > 2 && age < 8) dot(p, c + (age % 2 ? 1 : -1), r - 1, cell * 0.24)
          ctx.fillStyle = color
          ctx.fill(p)
        }
      }
    }
  }
}

// 효과 시작. 멈추는 함수를 돌려준다.
// - hot: 김이 날 지역 번호들
// - pour: { snapshot: 바꾸기 전 지도 그림(캔버스), dir: 'up'(붓기) | 'down'(빠지기) } — 없으면 붓기 생략
// - soup: false면 바다 물결·건더기·김 없이 붓기만 (여행 모드로 돌아갈 때)
// - still: 움직임 줄이기 설정이면 멈춘 한 장면만 그린다 (붓기 생략)
// - avoid: 건더기가 피할 화면 상자들 (떠 있는 카드·범례·캐릭터)
export function startSoupFx(canvas, grid, { hot = [], pour = null, soup = true, still = false, avoid = [], onPoured } = {}) {
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(grid.w * dpr)
  canvas.height = Math.round(grid.h * dpr)
  canvas.style.width = `${grid.w}px`
  canvas.style.height = `${grid.h}px`
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const { cell, cols, rows } = grid
  const paintSoup = soup ? soupPainter(grid, { hot, avoid }) : null
  const drawSoup = (f) => paintSoup(ctx, f)

  const dot = (p, c, r, radius) => {
    const x = (c + 0.5) * cell
    const y = (r + 0.5) * cell
    p.moveTo(x + radius, y)
    p.arc(x, y, radius, 0, Math.PI * 2)
  }

  // 4) 국물 붓기: level(0~1) = 국물 높이. 위쪽은 바꾸기 전 지도, 아래쪽은 새 지도.
  //    국물 표면은 출렁이는 빨간 점 줄.
  function drawPour(level, f) {
    const { snapshot, dir } = pour
    const y = grid.h * (1 - level) // 국물 표면 높이 (화면 좌표)
    ctx.save()
    ctx.beginPath()
    // 붓기(up): 표면 위쪽은 아직 예전 지도 / 빠지기(down): 표면 아래쪽이 아직 예전(국물) 지도
    if (dir === 'up') ctx.rect(0, 0, grid.w, Math.max(0, y))
    else ctx.rect(0, y, grid.w, grid.h - y)
    ctx.clip()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(snapshot, 0, 0)
    ctx.restore()
    // 표면: 출렁이는 두 줄
    const top = new Path2D()
    const hi = new Path2D()
    for (let c = 0; c < cols; c++) {
      const wave = Math.round(Math.sin(c * 0.25 + f * 0.9) * 1.2 + Math.sin(c * 0.07 - f * 0.4))
      const r = Math.round(y / cell) + wave
      if (r < 0 || r >= rows) continue
      dot(top, c, r, cell * 0.4)
      if ((c + f) % 5 === 0) dot(hi, c, r - 1, cell * 0.3)
    }
    ctx.fillStyle = FX_COLORS.surface
    ctx.shadowColor = FX_COLORS.surfaceHi
    ctx.shadowBlur = 6 * dpr
    ctx.fill(top)
    ctx.fillStyle = FX_COLORS.surfaceHi
    ctx.fill(hi)
    ctx.shadowBlur = 0
  }

  let raf = 0
  let last = -1
  let t0 = 0
  let pouring = !!pour && !still
  const tick = (t) => {
    raf = requestAnimationFrame(tick)
    t0 ||= t
    const f = Math.floor(((t - t0) / 1000) * FPS)
    if (f === last) return
    last = f
    ctx.clearRect(0, 0, grid.w, grid.h)
    if (soup) drawSoup(f)
    if (pouring) {
      const p = Math.min(1, (t - t0) / POUR_MS)
      const eased = 1 - (1 - p) ** 2 // 처음엔 콸콸, 끝에선 천천히
      // 다 붓거나 다 빠진 장면에선 국물 표면 줄을 그리지 않는다
      // (여행 모드로 돌아갈 때 마지막 표면 줄이 화면 맨 아래에 빨간 점으로 남아 있었다, 2026-12-16)
      if (p < 1) drawPour(pour.dir === 'up' ? eased : 1 - eased, f)
      else {
        pouring = false
        onPoured?.()
      }
    }
    if (!soup && !pouring) cancelAnimationFrame(raf)
  }

  if (still) {
    if (soup) drawSoup(0)
    onPoured?.()
  } else raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

export { POUR_MS }
