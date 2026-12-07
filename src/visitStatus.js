// 지역별 상태 4가지와 색깔 (다크 도트 지도 · 네온 라임).
// 어두운 바탕에서 "좋았던 곳일수록 밝게 빛나게" 정했다.
// 흑백으로 봐도 단계가 구분되게 밝기 차이를 맞춰 뒀다 (명도 대비 2.1 이상).
export const STATUSES = [
  { key: 'high', label: '만족도 상', short: '상', color: '#C8FF00', level: 3 },
  { key: 'mid', label: '만족도 중', short: '중', color: '#7FB21C', level: 2 },
  { key: 'low', label: '만족도 하', short: '하', color: '#527018', level: 1 },
  { key: 'none', label: '안 가봄', short: '안 가봄', color: '#262A25', level: 0 },
]

// 지도 바탕에 쓰는 색
export const BOARD = {
  bg: '#050605', // 화면 바탕
  sea: '#0E100E', // 바다에 찍는 아주 흐린 점
  glow: 'high', // 이 상태의 점에만 빛번짐을 준다
}

// 상태 이름 ↔ 데이터의 rating 숫자(1·2·3). 'none'은 DB에 줄이 없는 상태라 숫자가 없다.
export const KEY_TO_RATING = { low: 1, mid: 2, high: 3 }
const RATING_TO_KEY = { 1: 'low', 2: 'mid', 3: 'high' }

export const STATUS_BY_KEY = Object.fromEntries(STATUSES.map((s) => [s.key, s]))

// 방문 목록 → "지역 id → 상태 이름" 표. 목록에 없는 지역은 'none'(안 가봄).
export function makeStatusMap(visits) {
  const map = new Map()
  for (const v of visits) {
    const key = RATING_TO_KEY[v.rating]
    if (key) map.set(v.id, key)
  }
  return map
}

export function statusOf(statusMap, id) {
  return statusMap.get(id) ?? 'none'
}
