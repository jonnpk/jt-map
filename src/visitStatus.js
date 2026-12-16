// 지역별 별점(만족도)과 색깔 (다크 도트 지도 · 네온 라임).
// 별점은 0.5 ~ 5점, 0.5점 단위 (0.5, 1, 1.5, … 5). DB에 줄이 없는 지역 = 안 가봄 (= 0).
// 어두운 바탕에서 "좋았던 곳일수록 밝게 빛나게": 별이 많을수록 밝은 라임색, 5점만 빛번짐.

export const STAR_MIN = 0.5
export const STAR_MAX = 5
export const STAR_STEP = 0.5

// 별점 → 점 색깔. 0.5점마다 한 칸씩, 모두 10가지.
// 예전 상/중/하 색 중 중(#7FB21C)·상(#C8FF00)은 3.5점·5점 자리에 그대로 있다.
// 낮은 별점도 '안 가봄'(회색)과 헷갈리지 않게 0.5점부터 초록빛이 확실히 돌게 했다.
// 색을 바꾸고 싶으면 이 표만 고치면 된다 (지도, 범례, 진행 바, 공유 이미지가 모두 이 표를 쓴다).
export const STAR_COLORS = {
  0.5: '#44591A',
  1: '#4C6719',
  1.5: '#557418',
  2: '#5E8119',
  2.5: '#6A921B',
  3: '#75A31C',
  3.5: '#7FB21C',
  4: '#98CE13',
  4.5: '#B0E70A',
  5: '#C8FF00',
}

export const NONE_COLOR = '#262A25' // 안 가봄

// 0.5 ~ 5 를 차례대로 (범례 등에서 쓴다)
export const STAR_VALUES = Object.keys(STAR_COLORS)
  .map(Number)
  .sort((a, b) => a - b)

// 지도 바탕에 쓰는 색
export const BOARD = {
  bg: '#050605', // 화면 바탕
  sea: '#0E100E', // 바다에 찍는 아주 흐린 점
  glowFrom: 5, // 이 별점 이상인 점에만 빛번짐을 준다
}

// 아무 숫자나 0.5 단위로 맞추고 0.5~5 범위 안으로 (이상한 값이 와도 화면이 깨지지 않게)
export function normalizeStars(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(STAR_MAX, Math.max(STAR_MIN, Math.round(n * 2) / 2))
}

// 지금 쓰는 색 묶음 + 점수 단계. 짬뽕 모드에서는 빨간 국물색 묶음(그릇 1~3개)으로 갈아 끼운다 (src/jjamppong.js).
// 안경을 바꿔 쓰는 것처럼: 지도 데이터는 그대로, 색과 단계만 바뀐다.
// values: 단계들(낮은 것부터) / max: 가장 높은 단계 / glowFrom: 이 단계 이상만 빛번짐 / unit: 'star' 별 | 'bowl' 그릇
const LIME = { colors: STAR_COLORS, none: NONE_COLOR, sea: '#0E100E', values: STAR_VALUES, max: STAR_MAX, glowFrom: 5, unit: 'star' }
let active = LIME
export function setPalette(palette) {
  active = palette ?? LIME
  BOARD.sea = active.sea
  BOARD.seaR = active.seaR ?? 0.17
  BOARD.glowFrom = active.glowFrom
}
// 지금 끼운 단계들 (여행 = 별 0.5 ~ 5, 짬뽕 = 그릇 1 ~ 3)
export const levels = () => active.values
export const levelMax = () => active.max
export const scaleUnit = () => active.unit
export const noneColor = () => active.none
// 지금 끼운 색 묶음 (기본 라임이면 null). 공유 이미지가 잠깐 다른 색으로 그린 뒤 되돌릴 때 쓴다.
export const getPalette = () => (active === LIME ? null : active)

export function colorOf(stars) {
  return stars > 0 ? active.colors[stars] : active.none
}

export function glows(stars) {
  return stars >= active.glowFrom
}

// 별점을 글자로: 3.5 → "3.5", 4 → "4.0" (자릿수를 맞춰서 숫자가 덜 흔들리게)
export function starText(stars) {
  return stars.toFixed(1)
}

// 방문 목록 → "지역 id → 별점" 표. 목록에 없는 지역은 0(안 가봄).
export function makeStarMap(visits) {
  const map = new Map()
  for (const v of visits) {
    const stars = normalizeStars(v.rating)
    if (stars) map.set(v.id, stars)
  }
  return map
}

export function starsOf(starMap, id) {
  return starMap.get(id) ?? 0
}

// 통계: 전체 · 가본 곳 · 퍼센트 · 평균 별점 · 별점별 개수
export function summarize(starMap, ids) {
  const total = ids?.length ?? 0
  const byStars = Object.fromEntries(levels().map((s) => [s, 0]))
  let visited = 0
  let sum = 0
  for (const id of ids ?? []) {
    const s = starsOf(starMap, id)
    if (!s) continue
    visited += 1
    sum += s
    byStars[s] += 1
  }
  return {
    total,
    visited,
    none: total - visited,
    percent: total ? Math.round((visited / total) * 100) : 0,
    average: visited ? sum / visited : 0,
    byStars,
  }
}

// 게임 체력바처럼 칸으로 나눈 진행 바의 칸 색깔들.
// 가본 곳을 별점 높은 순으로 세우고, 칸마다 그 자리에 있는 지역의 색을 칠한다 (뒤쪽은 안 가봄 색).
export function hpCells(starMap, ids, cellCount) {
  const total = ids?.length ?? 0
  if (!total) return []
  const sorted = ids.map((id) => starsOf(starMap, id)).sort((a, b) => b - a)
  const cells = []
  for (let j = 0; j < cellCount; j++) {
    const s = sorted[Math.min(total - 1, Math.floor(((j + 0.5) / cellCount) * total))]
    cells.push(s)
  }
  return cells
}
