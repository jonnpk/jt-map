// 링크 미리보기 그림(public/og.png)을 다시 만드는 스크립트.
// 사이트의 공유 이미지 코드(src/shareImage.js)를 브라우저에서 그대로 돌려서 사진으로 저장한다.
//
// 쓰는 법 (디자인을 바꿨을 때만 필요):
//   1) 터미널 하나에서  npx vite --port 5173
//   2) 다른 터미널에서  node scripts/make-og.cjs
// Playwright(브라우저 자동 조종 도구)가 설치돼 있어야 한다:  npm i -D playwright && npx playwright install chromium
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const BASE = process.argv[2] || 'http://localhost:5173'
const OUT = path.join(__dirname, '..', 'public', 'og.png')

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(BASE + '/')
  const dataUrl = await page.evaluate(async () => {
    const { renderShareImage } = await import('/src/shareImage.js')
    return (await renderShareImage('og')).toDataURL('image/png')
  })
  fs.writeFileSync(OUT, Buffer.from(dataUrl.split(',')[1], 'base64'))
  console.log('저장:', OUT)
  await browser.close()
})()
