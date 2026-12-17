// 링크 미리보기 그림(public/og.png)을 다시 만드는 스크립트.
// 사이트의 공유 이미지 코드(src/shareImage.js)를 브라우저에서 그대로 돌려서 사진으로 저장한다.
// 그림 속 지도는 "만든 날의 방문 기록"으로 칠한다 (별점별 색 + 5점 빛번짐 + 시·도 경계선).
// 방문 기록이 많이 바뀌었으면 다시 돌려서 새로 찍으면 된다.
//
// 쓰는 법:
//   1) 터미널 하나에서  npx vite --port 5173
//   2) 다른 터미널에서  node scripts/make-og.cjs
//      → .env 의 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 로 방문 기록을 읽는다.
//      (인터넷이 막힌 곳에서는 방문 기록 JSON 파일을 직접 줄 수도 있다:
//       node scripts/make-og.cjs --visits visits.json   ← [{ "region_id": "26000", "rating": 5 }, ...])
//   3) 카톡이 예전 그림을 계속 보여 주면 index.html·api/city.js 의 og.png?v= 숫자를 올린다.
// Playwright(브라우저 자동 조종 도구)가 설치돼 있어야 한다:  npm i -D playwright && npx playwright install chromium
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
const flag = args.indexOf('--visits')
const visitsFile = flag >= 0 ? args.splice(flag, 2)[1] : null
const BASE = args[0] || 'http://localhost:5173'
const OUT = path.join(__dirname, '..', 'public', 'og.png')

// .env 파일에서 KEY=값 줄을 읽는다
function readEnv() {
  const file = path.join(__dirname, '..', '.env')
  if (!fs.existsSync(file)) return {}
  const env = {}
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/)
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
  return env
}

async function loadVisits() {
  if (visitsFile) return JSON.parse(fs.readFileSync(visitsFile, 'utf8'))
  const env = { ...readEnv(), ...process.env }
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('.env 에 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 가 없어요 (또는 --visits 파일을 주세요)')
  const res = await fetch(`${url}/rest/v1/visits?select=region_id,rating`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!res.ok) throw new Error(`방문 기록을 못 읽었어요 (HTTP ${res.status})`)
  return res.json()
}

;(async () => {
  const visits = await loadVisits()
  console.log('방문 기록', visits.length, '곳')
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(BASE + '/')
  const dataUrl = await page.evaluate(async (rows) => {
    const { renderShareImage } = await import('/src/shareImage.js')
    const { makeStarMap } = await import('/src/visitStatus.js')
    const starMap = makeStarMap(rows.map((r) => ({ id: String(r.region_id), rating: r.rating })))
    return (await renderShareImage('og', starMap)).toDataURL('image/png')
  }, visits)
  fs.writeFileSync(OUT, Buffer.from(dataUrl.split(',')[1], 'base64'))
  console.log('저장:', OUT)
  await browser.close()
})()
