import * as d3 from 'd3'

// 시도 이름을 짧게 (툴팁·시트에 쓴다)
const SIDO_SHORT = {
  서울특별시: '서울',
  부산광역시: '부산',
  대구광역시: '대구',
  인천광역시: '인천',
  전남광주통합특별시: '전남광주',
  대전광역시: '대전',
  울산광역시: '울산',
  세종특별자치시: '세종',
  경기도: '경기',
  강원특별자치도: '강원',
  충청북도: '충북',
  충청남도: '충남',
  경상북도: '경북',
  경상남도: '경남',
  제주특별자치도: '제주',
  전북특별자치도: '전북',
}

// 지도 파일은 다각형 꼭짓점이 반시계 방향으로 저장돼 있는데,
// d3는 시계 방향을 "안쪽"으로 본다. 그래서 꼭짓점 순서를 뒤집어 준다.
export function rewind(feature) {
  const g = feature.geometry
  const flip = (polygon) => polygon.map((ring) => [...ring].reverse())
  const coordinates = g.type === 'Polygon' ? flip(g.coordinates) : g.coordinates.map(flip)
  return { ...feature, geometry: { ...g, coordinates } }
}

// 지도 조각마다 화면에 보여줄 정보를 만든다.
// - label: 이름이 겹치는 지역(예: 고성군)은 시도를 앞에 붙인다.
// - sido: 서울·부산처럼 시도 전체가 한 조각이면 굳이 다시 쓰지 않는다.
export function makeRegions(features) {
  const nameCount = d3.rollup(features, (v) => v.length, (f) => f.properties.name)
  const sidoCount = d3.rollup(features, (v) => v.length, (f) => f.properties.sido)
  return features.map((f) => {
    const { id, name, sido } = f.properties
    const short = SIDO_SHORT[sido] ?? sido
    return {
      id,
      name,
      label: nameCount.get(name) > 1 ? `${short} ${name}` : name,
      sido: sidoCount.get(sido) > 1 ? sido : null,
      sidoShort: sidoCount.get(sido) > 1 ? short : null,
    }
  })
}
