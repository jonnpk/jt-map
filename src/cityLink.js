// 도시 링크: https://www.jt-map.com/?city=속초시 처럼 주소 뒤에 도시 이름을 붙이면
// 그 도시 정보(시트·카드)가 바로 펼쳐진다. 책에 꽂은 책갈피처럼, 받은 사람이 바로 그 쪽을 연다.
// 짬뽕 모드로 열고 싶으면 ?mode=jj&city=속초시
//
// 이 파일은 화면(App.jsx·CityShare.jsx)과 링크 미리보기 서버 함수(api/city.js)가 같이 쓴다.
// 그래서 브라우저 전용 기능(window 등)은 쓰지 않는다.

// 지역 → 주소에 붙일 이름. 화면 이름(label) 그대로, 띄어쓰기만 '-'로 (예: "강원 고성군" → "강원-고성군")
export const citySlug = (region) => region.label.replaceAll(' ', '-')

// 비교용으로 다듬기: 띄어쓰기·'-'·'_' 빼기
const clean = (s) => String(s ?? '').replace(/[\s\-_]/g, '')

// 주소의 ?city= 값으로 지역 찾기. 사람이 손으로 쳐도 찾히게 여러 모양을 받아 준다.
//  - 지역 번호 (예: 51210)
//  - 화면 이름 (예: 속초시, 강원-고성군, 강원 고성군)
//  - 이름이 하나뿐이면 시도 없이 (예: 속초시), '시'·'군'을 빼고도 (예: 속초, 서귀포)
// regions: [{ id, name, label }] (src/regions.js 의 makeRegions 결과)
export function findCity(regions, value) {
  const want = clean(value)
  if (!want || !regions?.length) return null
  const exact = regions.find((r) => r.id === want || clean(r.label) === want)
  if (exact) return exact
  const only = (list) => (list.length === 1 ? list[0] : null)
  return (
    only(regions.filter((r) => clean(r.name) === want)) ??
    only(regions.filter((r) => clean(r.name).replace(/[시군]$/, '') === want))
  )
}

// 공유할 주소 만들기. origin = 사이트 주소 (예: https://www.jt-map.com)
export function cityUrl(origin, region, mode = 'travel') {
  const params = new URLSearchParams()
  if (mode === 'jj') params.set('mode', 'jj')
  params.set('city', citySlug(region))
  return `${origin}/?${params}`
}

// 사람이 읽는 주소 (한글이 %EC%86%8D… 처럼 깨져 보이지 않게). 화면·그림에 글자로 보여줄 때 쓴다.
export const readableUrl = (url) => {
  try {
    return decodeURI(url)
  } catch {
    return url
  }
}
