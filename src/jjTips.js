import { cleanNaverUrl } from './places.js'

// 방문자 제보 (2026-12-16 짬뽕 맛집 제보, 2026-12-17 여행 모드 "여기 가 보세요!" 장소 추천도 같은 틀):
// 방문자 누구나 지도에 없는 곳을 JONN에게 알려 주는 기능. DB 한 표(jj_tips)에 kind 'jj' | 'travel' 로 구분한다.
// 비유: 가게 앞 건의함. 누구나 쪽지를 넣을 수 있지만 열어 보는 건 JONN(관리자)만.
// 제보는 지도에 바로 오르지 않는다. JONN이 먹어 보고 관리자 화면 "제보함"에서 지도에 올린다.
// DB 표: Supabase jj_tips (supabase/jj-tips.sql). 화면: 제보 창 src/TipDialog.jsx, 관리자 제보함 src/AdminTips.jsx

// 모드별 문구. 'jj' = 짬뽕 맛집 제보, 'travel' = 여행 장소 추천
export const TIP_TEXT = {
  jj: {
    title: '짬뽕 맛집 제보',
    hint: '지도에 없는 짬뽕 맛집을 알려 주세요',
    nameLabel: '가게 이름',
    button: '맛집 제보',
    cardLine: '아는 짬뽕 맛집, 지도에 없나요?',
    sheetSeen: (r) => `${r}에 다른 짬뽕 맛집 아세요?`,
    sheetNew: (r) => `${r} 짬뽕 맛집을 알려 주세요`,
    memoHolder: '예: 불맛이 진해요',
    thanks: '직접 먹어 보고 맛있으면 지도에 올릴게요.',
    foot: '보낸 제보는 JONN만 봐요. JONN이 직접 먹어 보고 지도에 올려요.',
  },
  travel: {
    title: '여기 가 보세요!',
    hint: '이 지역에 가면 꼭 가 볼 곳을 JONN에게 추천해 주세요',
    nameLabel: '장소 이름',
    button: '장소 추천',
    cardLine: '가 볼 만한 곳, 추천해 주세요',
    sheetSeen: (r) => `${r}에 가면 꼭 가 볼 곳 아세요?`,
    sheetNew: (r) => `${r}에 가면 가 볼 곳을 알려 주세요`,
    memoHolder: '예: 해 질 녘 바다가 최고예요',
    thanks: '직접 가 보고 좋으면 JONN\'s Pick에 올릴게요.',
    foot: '보낸 추천은 JONN만 봐요. JONN이 직접 가 보고 지도에 올려요.',
  },
}

export const TIP_NAME_MAX = 60 // 가게 이름 (jjamppong 표와 같음)
export const TIP_MEMO_MAX = 60 // 추천 한마디
export const TIP_SENDER_MAX = 30 // 보내는 사람 (인스타 아이디나 별명)
export const TIP_COOLDOWN_MS = 60 * 1000 // 같은 기기에서 연달아 보내기 막기 (1분)
export const TIP_MIN_FILL_MS = 3000 // 창을 열고 3초 안에 다 채워 보내면 사람이 아닌 로봇으로 본다
const LAST_KEY = 'jt-map:jj-tip-at' // 마지막으로 보낸 시각 (이 기기 브라우저에만 저장)

// 네이버 지도 앱 "공유 → 복사"로 복사한 글은 이렇게 생겼다 (src/places.js 의 cleanNaverUrl 설명):
//   [네이버 지도]
//   가게 이름
//   주소
//   https://naver.me/xxxx
// 링크 칸에 이 글을 통째로 붙여넣으면 주소만 골라내고(cleanNaverUrl), 가게 이름 칸이 비어 있으면 이름도 채워 준다.
export function nameFromNaverShare(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/https?:\/\//.test(l) && !/^\[?\s*네이버\s*지도\s*\]?$/.test(l))
  // 주소 줄은 건너뛴다 (시·도 이름이나 '로/길 + 숫자'로 시작·끝나는 줄)
  const name = lines.find((l) => !/^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주)/.test(l))
  return name && name.length <= TIP_NAME_MAX ? name : ''
}

// 링크 검사: 네이버 지도 주소만 받는다. 돌려주는 값은 cleanNaverUrl 과 같다
// (빈칸 = null, 네이버 주소 = 그 주소, 다른 주소 = undefined)
export const tipUrl = (text) => cleanNaverUrl(text)

// 같은 기기에서 방금 보냈는지 (몇 초 남았는지 돌려줌, 0이면 보내도 됨)
export function cooldownLeft() {
  try {
    const at = Number(localStorage.getItem(LAST_KEY)) || 0
    return Math.max(0, at + TIP_COOLDOWN_MS - Date.now())
  } catch {
    return 0
  }
}
export function markSent() {
  try {
    localStorage.setItem(LAST_KEY, String(Date.now()))
  } catch {
    // 사생활 보호 모드 등으로 저장이 안 되면 그냥 넘어간다 (DB 쪽 문지기가 한 번 더 막는다)
  }
}

// 지역 이름을 문장에 넣을 때: "강릉시" → "강릉", "서울 마포구" → "마포구", "울산" → "울산"
export function shortRegionName(region) {
  if (!region) return ''
  const n = region.name ?? region.label ?? ''
  return n.length > 2 && /[시군]$/.test(n) ? n.slice(0, -1) : n
}
