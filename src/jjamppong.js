// 짬뽕 모드 (시안): 같은 도트 지도를 "짬뽕 점수" 안경으로 바꿔 끼운다.
// 지역 색 = 그 지역에서 먹은 짬뽕 중 가장 높은 점수 (0.5 ~ 5, 별점과 같은 단위).
// ※ 시안 단계라 아래 짬뽕집 목록은 모두 지어낸 예시 데이터다.

// 빨간 국물색 후보 3가지. 주황 쪽으로 기울지 않게 색상(hue)을 0도(순수 빨강) ~ 337도(체리) 사이에 묶었다.
// 별점과 똑같이 0.5점마다 한 칸, 모두 10칸. 5점만 빛번짐.
export const JJ_PALETTES = {
  A: {
    name: '크림슨 칠리',
    none: '#2B2426',
    sea: '#2E0E17', // 바다 = 국물: 어두운 짬뽕 국물색 점
    seaR: 0.22, // 국물 점은 여행 모드 바다 점보다 조금 크게
    colors: {
      0.5: '#4A1220', 1: '#5D1525', 1.5: '#70172A', 2: '#851A2F', 2.5: '#991C34',
      3: '#AE1D39', 3.5: '#C41E3E', 4: '#D72346', 4.5: '#EB284D', 5: '#FF2D55',
    },
  },
  B: {
    name: '고추기름 레드',
    none: '#2B2424',
    sea: '#2E1010', // 바다 = 국물: 어두운 짬뽕 국물색 점
    seaR: 0.22, // 국물 점은 여행 모드 바다 점보다 조금 크게
    colors: {
      0.5: '#4C1212', 1: '#5F1414', 1.5: '#731615', 2: '#881816', 2.5: '#9D1917',
      3: '#B21918', 3.5: '#C81818', 4: '#DA1E1E', 4.5: '#EC2424', 5: '#FF2A2A',
    },
  },
  C: {
    name: '체리 레드',
    none: '#2B2428',
    sea: '#110D0F',
    colors: {
      0.5: '#4A1030', 1: '#5E1337', 1.5: '#72153F', 2: '#871746', 2.5: '#9C184E',
      3: '#B21956', 3.5: '#C8195E', 4: '#DA2068', 4.5: '#EC2773', 5: '#FF2E7E',
    },
  },
}

// 국물 종류 꼬리표 (DB 값 그대로 화면에 쓴다)
export const SOUPS = ['빨간', '하얀', '굴', '기타']
export const SOUP_COLORS = {
  빨간: 'var(--high)', // 지금 팔레트의 가장 밝은 빨강
  하얀: '#F1EEF2',
  굴: '#7FD6E8',
  기타: '#B79BFF',
}

// 중국집 그릇의 빨간 번개무늬(뇌문) 띠를 CSS 배경 그림으로 만든다 (카드 윗변에 두른다).
// 6칸마다 되풀이되는 무늬 + 위아래 줄. 짬뽕 그릇 그림(soupScene.js)과 같은 무늬다.
const MEANDER = ['######', '#####.', '....#.', '###.#.', '#...#.', '#####.', '######']
export function meanderUrl(color) {
  const rects = MEANDER.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x='${x}' y='${y}' width='1' height='1'/>` : '')))
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 6 7' shape-rendering='crispEdges' fill='${color}'>${rects.join('')}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

// 지역별 "최고 점수" 표 (별점 starMap과 같은 모양이라 지도·범례·진행 바·검색을 그대로 쓴다)
export function bestScoreMap(shops) {
  const map = new Map()
  for (const s of shops) map.set(s.region_id, Math.max(map.get(s.region_id) ?? 0, s.score))
  return map
}

// 지역별 짬뽕집 목록 (점수 높은 순, 인생 짬뽕이 맨 위)
export function groupShops(shops) {
  const map = new Map()
  for (const s of shops) {
    if (!map.has(s.region_id)) map.set(s.region_id, [])
    map.get(s.region_id).push(s)
  }
  for (const list of map.values()) list.sort((a, b) => b.best - a.best || b.score - a.score)
  return map
}

// ───────── 예시 데이터 (시안용, 지어낸 가게) ─────────
const row = (id, region_id, name, score, soup, spicy, fire, noodle, memo, best = false) => ({
  id,
  region_id,
  name,
  score,
  soup,
  spicy,
  fire,
  noodle,
  memo,
  best,
  naver_url: 'https://naver.me/example',
})

export const SAMPLE_SHOPS = [
  row('j1', '52130', '해월각', 5, '빨간', 4, 5, 4.5, '불향 폭발, 홍합 산더미', true),
  row('j2', '52130', '청해반점', 4, '빨간', 3, 4, 4, '국물이 진하고 달큰함'),
  row('j3', '52130', '바다향짬뽕', 3.5, '하얀', 1, 3, 3.5, '해물 하얀 국물'),
  row('j4', '44150', '진홍각', 4.5, '빨간', 5, 4.5, 4, '맵고 걸쭉, 땀 줄줄'),
  row('j5', '44150', '금강루', 3.5, '굴', 2, 2.5, 4, '겨울 한정 굴짬뽕'),
  row('j6', '51150', '용궁반점', 4.5, '기타', 3, 3.5, 4, '짬뽕순두부, 해장 최고'),
  row('j7', '41220', '만리향', 4, '빨간', 3, 4, 3.5, '고기짬뽕 스타일'),
  row('j8', '11000', '백운루', 4, '빨간', 3, 4, 4, '차돌 듬뿍'),
  row('j9', '11000', '홍등반점', 3, '하얀', 1, 2, 3.5, '맑고 시원'),
  row('j10', '26000', '해운각', 3.5, '빨간', 4, 3.5, 3, '오징어 많음'),
  row('j11', '27000', '불꽃짬뽕', 4.5, '빨간', 5, 5, 4, '대구식 고기 짬뽕'),
  row('j12', '28000', '홍루', 3, '빨간', 2, 3, 3, '무난무난'),
  row('j13', '52110', '풍년각', 2.5, '빨간', 3, 2, 3, '면이 퍼짐'),
  row('j14', '43110', '태원반점', 3.5, '하얀', 2, 3, 4, '굴 들어간 하얀 국물'),
  row('j15', '47110', '영일각', 4, '굴', 3, 3.5, 4, '굴 듬뿍 겨울짬뽕'),
  row('j16', '51210', '동명루', 2, '빨간', 2, 1.5, 2.5, '평범'),
  row('j17', '12130', '돌산각', 4.5, '빨간', 4, 4.5, 4.5, '돌게 한 마리 통째로'),
  row('j18', '50110', '탐라각', 1.5, '하얀', 1, 1, 2, '아쉬움'),
]
