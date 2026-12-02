// 지역별 상태 4가지와 색깔.
// 만족도는 같은 파란색을 연한 색(하)에서 진한 색(상) 순서로 쓰고,
// 안 가본 곳은 색이 없는 회색으로 둬서 한눈에 구분되게 한다.
export const STATUSES = [
  { key: 'none', label: '안 가봄', color: '#d9d8d4' },
  { key: 'low', label: '만족도 하', color: '#86b6ef' },
  { key: 'mid', label: '만족도 중', color: '#2a78d6' },
  { key: 'high', label: '만족도 상', color: '#104281' },
]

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
