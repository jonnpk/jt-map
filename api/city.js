import { REGIONS } from './_regions.js'
import { citySlug, findCity } from '../src/cityLink.js'
import { GU_REGIONS, SEOUL_ID, isSeoulGu } from '../src/seoulGu.js'
import { JJ_SUBTITLE } from '../src/texts.js'
import { bowlText } from '../src/jjamppong.js'

// ─────────────────────────────────────────────────────────────
// 도시 링크 미리보기 (카톡·인스타 DM·페이스북 등에 ?city= 링크를 붙였을 때 뜨는 카드)
//
// 사이트는 "빈 상자(index.html) + 자바스크립트가 나중에 내용을 채우는" 방식이라,
// 링크 미리보기를 만드는 로봇(카톡 스크랩 등)은 자바스크립트를 안 돌려서 늘 같은 제목만 본다.
// 그래서 vercel.json 이 "?city= 가 붙은 주소 + 미리보기 로봇" 일 때만 이 함수로 보낸다.
// 이 함수는 도시 이름·별점·장소 몇 곳을 적은 짧은 안내장(HTML)만 돌려준다. 사람(브라우저)은 평소처럼 사이트가 열린다.
// 비유: 손님(사람)은 가게 안으로 바로 들어오고, 전단지 배달부(로봇)에게만 그 도시 전단지를 건네는 것.
//
// 데이터는 Supabase 에서 읽는다 (Vercel 환경 변수 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY — 사이트와 같은 공개 키).
// DB가 잠들어 있거나 느리면 기다리지 않고 도시 이름만 적어서 보낸다.
// ─────────────────────────────────────────────────────────────

const SITE = 'https://www.jt-map.com'
const PICK = "JONN's Pick" // src/texts.js 의 PLACES_TITLE 과 같게
const WAIT_MS = 2500

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const star = (n) => Number(n).toFixed(1) // 4 → "4.0" (화면의 starText 와 같다)

// Supabase 에서 표 한 개 읽기 (못 읽으면 빈 목록)
async function rest(table, query) {
  const base = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!base || !key) return []
  try {
    const res = await fetch(`${base}/rest/v1/${table}?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(WAIT_MS),
    })
    return res.ok ? await res.json() : []
  } catch {
    return []
  }
}

// 이름 몇 개를 " · "로 잇고, 넘치면 "외 N곳"
function names(list, max = 3) {
  const shown = list.slice(0, max).map((p) => p.name)
  const rest = list.length - shown.length
  return shown.join(' · ') + (rest > 0 ? ` 외 ${rest}곳` : '')
}

// 미리보기에 쓸 제목·설명 만들기
export async function cityPreview(region, jj) {
  const id = encodeURIComponent(region.id)
  if (jj) {
    // 서울 짬뽕집은 구 번호(11110 ~ 11740)로 적혀 있어서, 서울이면 11로 시작하는 줄을 모두 읽는다 (src/seoulGu.js)
    const where = region.id === SEOUL_ID ? 'like.11*' : `eq.${id}`
    const shops = await rest('jjamppong', `select=name,bowls&region_id=${where}`)
    shops.sort((a, b) => b.bowls - a.bowls)
    const best = shops.length ? Math.max(...shops.map((s) => Number(s.bowls))) : 0
    return {
      title: best ? `${region.label} 짬뽕 · 최고 ${bowlText(best)}` : `${region.label} 짬뽕`,
      description: shops.length ? `짬뽕집 ${shops.length}곳: ${names(shops)} | ${JJ_SUBTITLE}` : JJ_SUBTITLE,
    }
  }
  // 별점은 서울 하나, 장소는 구마다 (2026-12-18 JONN, src/seoulGu.js):
  //  서울 = 서울 별점 + 서울·모든 구 장소(11로 시작하는 번호) / 구 = 별점 없이 그 구 장소
  const gu = isSeoulGu(region.id)
  const placeWhere = region.id === SEOUL_ID ? 'like.11*' : `eq.${id}`
  const [visits, places] = await Promise.all([
    gu ? [] : rest('visits', `select=rating&region_id=eq.${id}`),
    rest('places', `select=name&region_id=${placeWhere}&order=created_at`),
  ])
  const rating = Number(visits[0]?.rating) || 0
  return {
    // 여행 별점은 "별 4.5" ('점'을 붙이면 지역을 평가하는 느낌이라 뺀다)
    title: rating ? `${region.label} · 별 ${star(rating)}` : region.label,
    description: places.length ? `${PICK} ${places.length}곳: ${names(places)} | JONN이 다녀온 대한민국` : 'JONN이 다녀온 대한민국 — 시·군 방문 도트 지도',
  }
}

export function previewHtml({ title, description, url }) {
  const t = esc(`${title} | JT·MAP`)
  const d = esc(description)
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<title>${t}</title>
<meta name="description" content="${d}" />
<link rel="canonical" href="${esc(url)}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="JT·MAP" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:image" content="${SITE}/og.png?v=20261217" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:locale" content="ko_KR" />
<meta name="twitter:card" content="summary_large_image" />
</head>
<body><a href="${esc(url)}">${t}</a><p>${d}</p></body>
</html>`
}

export async function GET(request) {
  const params = new URL(request.url).searchParams
  const jj = params.get('mode') === 'jj'
  // 서울 구(예: 마포구) 링크도 받는다 (여행·짬뽕 모두)
  const region = findCity([...REGIONS, ...GU_REGIONS], params.get('city'))
  const query = new URLSearchParams()
  if (jj) query.set('mode', 'jj')
  if (region) query.set('city', citySlug(region))
  const url = `${SITE}/${query.size ? `?${query}` : ''}`
  const meta = region
    ? await cityPreview(region, jj)
    : { title: 'JONN이 다녀온 대한민국', description: '시·군 단위로 가본 곳과 안 가본 곳을 한눈에 보는 도트 지도' }
  return new Response(previewHtml({ ...meta, url }), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      // 10분 동안은 같은 답을 재사용 (별점을 고치면 길어도 10분 뒤 미리보기에 반영. 카톡은 자기 쪽에도 따로 저장해 둔다)
      'cache-control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400',
    },
  })
}
