import { regionsOfShop } from './seoulGu.js'

// 짬뽕 모드: 같은 도트 지도를 "짬뽕 점수" 안경으로 바꿔 끼운다.
// 지역 색 = 그 지역에서 먹은 짬뽕집 중 가장 높은 점수 (그릇 1 ~ 3개).
// 짬뽕집 기록은 Supabase 의 jjamppong 표 (supabase/jjamppong.sql). 한 줄 = 짬뽕집 한 곳.

// 짬뽕 점수 = 그릇 1 ~ 3개 (2026-12-16 JONN 결정. 미쉐린 별처럼 지도에 오른 것 자체가 맛집이라는 뜻.
// 예전 별 0.5 ~ 5는 올라가는 집이 다 4점 이상이라 차이가 안 보였다). 3개가 최고.
export const BOWL_MAX = 3
export const BOWL_VALUES = [1, 2, 3]
// 이상한 값이 와도 1 ~ 3 안으로
export function normalizeBowls(value) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(BOWL_MAX, Math.max(1, n))
}
// 작은 도트 그릇 (7×5칸): 진행 바 한 칸, 그릇 점수 한 개
export const MINI_BOWL = ['#######', '#######', '.#####.', '..###..', '.#####.']

// 단계 이름 (2026-12-16 JONN: 그릇 그림만으로는 무슨 뜻인지 헷갈려서). 그릇 1개도 별 4점쯤인 맛집이다.
// 3개 "인생짬뽕"은 아직 만나지 못한 한 그릇을 위해 열어 둔 자리 (JONN: 지금까지 간 곳 중엔 아직 없음).
export const BOWL_NAMES = { 1: '맛집', 2: '찐맛집', 3: '인생짬뽕' }
export const bowlName = (n) => BOWL_NAMES[normalizeBowls(n)] ?? ''

// 글자로 쓸 때 (카톡 미리보기·공유 문구): 단계 이름 (예: "찐맛집")
export const bowlText = (n) => bowlName(n)

// 짬뽕 모드 색: 고추기름 레드 (2026-12-15 JONN 선택. 후보였던 크림슨 칠리·체리 레드는 프로젝트 파일 jjamppong/01-palettes.png)
// 주황 쪽으로 기울지 않게 색상(hue)을 0도(순수 빨강)에 묶었다.
// shades: 빨강 10단계 (카드 테두리·번개무늬 등 화면 색에 쓴다. 그릇 그림 src/soupScene.js, 지도 효과 src/soupFx.js 도 이 색들에 맞춤)
// colors: 그릇 1 ~ 3개 → 지도 점 색. 3개만 빛번짐. 색을 바꾸려면 이 표만 고치면 된다.
const SHADES = {
  0.5: '#4C1212', 1: '#5F1414', 1.5: '#731615', 2: '#881816', 2.5: '#9D1917',
  3: '#B21918', 3.5: '#C81818', 4: '#DA1E1E', 4.5: '#EC2424', 5: '#FF2A2A',
}
export const JJ_PALETTE = {
  none: '#2B2424', // 안 먹어봄
  sea: '#2E1010', // 바다 = 국물: 어두운 짬뽕 국물색 점
  seaR: 0.22, // 국물 점은 여행 모드 바다 점보다 조금 크게
  shades: SHADES,
  colors: { 1: SHADES[2.5], 2: SHADES[4], 3: SHADES[5] },
  values: BOWL_VALUES,
  max: BOWL_MAX,
  glowFrom: BOWL_MAX,
  unit: 'bowl',
}

// 대표 메뉴 꼬리표: 그 집의 주무기 짬뽕 (DB 칸 menu, 2026-12-16 국물 종류 → 대표 메뉴로 바꿈)
// 메뉴를 늘리려면 여기 두 줄과 DB 규칙(supabase/jjamppong-menu.sql)을 같이 고친다.
export const MENUS = ['해물짬뽕', '차돌짬뽕', '굴짬뽕', '짬뽕순두부']
export const MENU_COLORS = {
  해물짬뽕: 'var(--high)', // 지금 팔레트의 가장 밝은 빨강
  차돌짬뽕: '#FF9EC4',
  굴짬뽕: '#7FD6E8',
  짬뽕순두부: '#B79BFF', // 2026-12-16 '그외' 자리를 짬뽕순두부로 (JONN 요청)
}
// 꼬리표 글자: 메뉴 이름 그대로 (예전엔 '그외'를 "짬뽕"으로 보여줬다)
export const menuLabel = (menu) => menu

// 중국집 그릇의 빨간 번개무늬(뇌문) 띠를 CSS 배경 그림으로 만든다 (카드 윗변에 두른다).
// 6칸마다 되풀이되는 무늬 + 위아래 줄. 짬뽕 그릇 그림(soupScene.js)과 같은 무늬다.
export const MEANDER = ['######', '#####.', '....#.', '###.#.', '#...#.', '#####.', '######']
export function meanderUrl(color) {
  const rects = MEANDER.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x='${x}' y='${y}' width='1' height='1'/>` : '')))
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 6 7' shape-rendering='crispEdges' fill='${color}'>${rects.join('')}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

// 지역별 "최고 그릇 수" 표 (별점 starMap과 같은 모양이라 지도·범례·진행 바·검색을 그대로 쓴다)
// 서울 구 가게는 그 구와 서울(전국 지도의 서울 점) 두 곳에 같이 센다 (src/seoulGu.js)
export function bestScoreMap(shops) {
  const map = new Map()
  for (const s of shops) {
    for (const id of regionsOfShop(s.region_id)) map.set(id, Math.max(map.get(id) ?? 0, normalizeBowls(s.bowls)))
  }
  return map
}

// 지역별 짬뽕집 목록 (그릇 많은 순, 같으면 먼저 적은 집). 서울 = 서울 모든 구의 가게
export function groupShops(shops) {
  const map = new Map()
  for (const s of shops) {
    for (const id of regionsOfShop(s.region_id)) {
      if (!map.has(id)) map.set(id, [])
      map.get(id).push(s)
    }
  }
  for (const list of map.values()) list.sort((a, b) => b.bowls - a.bowls || a.created_at.localeCompare(b.created_at))
  return map
}
