// "인상적인 장소" 관련 공통 규칙 (분류 목록, 네이버 지도 링크 검사, 지역별로 묶기).

// 분류 5가지 (2026-12-15: 전시 = 박물관·미술관·갤러리 추가, 유적지는 관광지로 합침, 상점 = 소품샵·기프트샵·편집숍·서점 추가). DB에도 이 한글 그대로 저장한다 (supabase/places.sql 의 check 규칙과 같아야 한다).
export const CATEGORIES = ['관광지', '전시', '식당', '카페', '상점']

// 분류마다 꼬리표 색 (어두운 바탕 위 네온사인 색). 주황·호박색 계열은 쓰지 않는다.
export const CATEGORY_COLORS = {
  관광지: '#4FD8FF', // 하늘
  식당: '#FF6FAE', // 분홍
  카페: '#5CFFB0', // 민트
  전시: '#5A82FF', // 코발트 파랑 (박물관·미술관·갤러리)
  상점: '#B79BFF', // 보라 (소품샵·기프트샵·편집숍·서점. 예전 유적지 색을 물려받음)
}

// 화면에 보이는 분류 이름. DB에는 왼쪽 값이 그대로 저장되고, 화면에만 오른쪽 이름으로 보인다.
// (2026-12-15 카페 → "카페·간식": 떡집·빵집처럼 간식으로 사 먹는 곳도 여기에.
//  식당 → "밥·술": 식사로 먹는 곳과 술집을 함께)
// 이름만 바꾸고 싶으면 여기만 고치면 된다. DB는 건드리지 않아도 된다.
export const CATEGORY_LABELS = {
  식당: '밥·술',
  카페: '카페·간식',
}
export const categoryLabel = (c) => CATEGORY_LABELS[c] ?? c

// 한 쪽(페이지)에 보여주는 장소 수
export const PLACES_PER_PAGE = 5

// 분류별 개수: [['식당', 3], ['카페', 2], …] (많은 순, 0개는 뺀다)
export function countByCategory(places) {
  return CATEGORIES.map((c) => [c, places.filter((p) => p.category === c).length])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
}

// 장소 목록 → "지역 id → 그 지역 장소들" 표. 먼저 등록한 장소가 위로 온다.
export function groupByRegion(places) {
  const map = new Map()
  for (const p of places) {
    if (!map.has(p.region_id)) map.set(p.region_id, [])
    map.get(p.region_id).push(p)
  }
  for (const list of map.values()) list.sort((a, b) => a.created_at.localeCompare(b.created_at))
  return map
}

// 네이버 지도 앱의 "공유 → 복사"는 이렇게 생긴 글을 통째로 준다:
//   [네이버 지도]
//   가게 이름
//   주소
//   https://naver.me/xxxx
// 그래서 붙여넣은 글에서 https:// 주소만 골라낸다.
// 돌려주는 값: 빈칸이면 null(링크 없음), 네이버 주소면 그 주소, 아니면 undefined(잘못된 링크).
export function cleanNaverUrl(text) {
  const raw = text.trim()
  if (!raw) return null
  const found = raw.match(/https:\/\/\S+/)
  if (!found) return undefined
  try {
    const url = new URL(found[0])
    const host = url.hostname
    const isNaver = host === 'naver.me' || host === 'naver.com' || host.endsWith('.naver.com')
    return isNaver ? url.href : undefined
  } catch {
    return undefined
  }
}
