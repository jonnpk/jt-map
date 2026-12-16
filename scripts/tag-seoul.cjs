// 서울 행정동만 골라서 구(id = 구 코드 5자리, name = 구 이름) 라벨을 붙인다.
// 짬뽕 모드의 "서울 확대 상자"에서 서울을 25개 구로 나눠 보여주려고 쓴다.
// 사용: node scripts/tag-seoul.js <원본 행정동 geojson> <출력 geojson>
const fs = require('fs')
const [src, out] = process.argv.slice(2)
const geo = JSON.parse(fs.readFileSync(src, 'utf8'))
const features = geo.features
  .filter((f) => f.properties.sido === '11')
  .map((f) => ({
    type: 'Feature',
    geometry: f.geometry,
    properties: { id: f.properties.sgg, name: f.properties.sggnm, sido: '서울' },
  }))
fs.writeFileSync(out, JSON.stringify({ type: 'FeatureCollection', features }))
console.log('서울 행정동', features.length, '개 → 구', new Set(features.map((f) => f.properties.id)).size, '개')
