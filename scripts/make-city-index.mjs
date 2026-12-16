// 링크 미리보기 서버 함수(api/city.js)가 쓰는 "지역 이름표"를 만든다.
// 지도 파일(public/korea-sigun.json, 270KB)을 서버에서 통째로 읽지 않으려고, 이름만 뽑아 작은 파일로 둔다.
// 지도 파일을 바꿨으면 다시 실행: node scripts/make-city-index.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { makeRegions } from '../src/regions.js'

const features = JSON.parse(readFileSync(new URL('../public/korea-sigun.json', import.meta.url))).features
const regions = makeRegions(features).map(({ id, name, label, sido }) => ({ id, name, label, sido }))
const out = `// 자동으로 만든 파일: node scripts/make-city-index.mjs (손으로 고치지 않는다)
// 지역 번호 · 이름 · 화면 이름(label, 이름이 겹치면 시도를 붙인 것) · 시도
export const REGIONS = ${JSON.stringify(regions)}
`
writeFileSync(new URL('../api/_regions.js', import.meta.url), out)
console.log(`api/_regions.js: ${regions.length}곳`)
