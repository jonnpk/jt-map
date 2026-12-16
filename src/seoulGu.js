// 짬뽕 모드 전용: 서울을 25개 구로 나눠 본다 (2026-12-16 JONN 요청 — 먹어본 짬뽕집이 거의 서울이라서).
// 여행 모드는 CLAUDE.md 규칙대로 서울 = 한 지역 그대로다.
//
// 비유: 전국 지도는 그대로 두고, 서울 위에 돋보기를 하나 더 얹은 것.
//  - 전국 지도의 "서울" 점 = 서울 전체 짬뽕집 중 최고 점수
//  - 오른쪽 "서울" 상자 = 구마다 그 구 짬뽕집 중 최고 점수
//
// 지도 모양: public/seoul-gu.json (행정동 지도에서 서울만 구별로 합친 것, scripts/build-seoul.sh)
// 짬뽕집 기록(jjamppong 표)의 region_id 에는 서울 가게면 구 번호(예: 마포구 11440)가 들어간다.

export const SEOUL_ID = '11000'

// 구 번호 → 구 이름 (통계청 시군구 코드, 지도 파일과 같은 값)
export const SEOUL_GU = {
  11110: '종로구', 11140: '중구', 11170: '용산구', 11200: '성동구', 11215: '광진구',
  11230: '동대문구', 11260: '중랑구', 11290: '성북구', 11305: '강북구', 11320: '도봉구',
  11350: '노원구', 11380: '은평구', 11410: '서대문구', 11440: '마포구', 11470: '양천구',
  11500: '강서구', 11530: '구로구', 11545: '금천구', 11560: '영등포구', 11590: '동작구',
  11620: '관악구', 11650: '서초구', 11680: '강남구', 11710: '송파구', 11740: '강동구',
}

export const isSeoulGu = (id) => Object.hasOwn(SEOUL_GU, id)

// 구를 화면 지역 정보 모양으로 (src/regions.js 의 makeRegions 결과와 같은 모양)
// 다른 광역시에도 중구·강서구 같은 이름이 있어서, 고를 땐 "서울 중구"처럼 서울을 붙여 보여준다.
export const GU_REGIONS = Object.entries(SEOUL_GU)
  .map(([id, name]) => ({ id, name, label: `서울 ${name}`, sido: null, sidoShort: null, gu: true }))
  .sort((a, b) => a.name.localeCompare(b.name, 'ko'))

// 짬뽕집이 있는 지역 번호 → 지도에서 칠할 지역들: 구면 [구, 서울], 아니면 [그 지역]
// (전국 지도의 서울 점도 구 가게들로 색이 정해지게)
export const regionsOfShop = (id) => (isSeoulGu(id) ? [id, SEOUL_ID] : [id])

// 서울 구 지도 모양 불러오기 (한 번만 받아서 지도·서울 카드가 같이 쓴다).
// 브라우저에서만 부른다 (api/city.js 도 이 파일을 쓰지만 이 함수는 안 부른다).
let guShapes = null
export function loadSeoulGu() {
  guShapes ??= fetch('/seoul-gu.json')
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
    .catch((e) => {
      guShapes = null // 실패하면 다음에 다시 시도
      throw e
    })
  return guShapes
}
