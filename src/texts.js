// 화면에 쓰는 문구 중 바꿔보고 싶을 만한 것들을 한곳에 모아 둔다.
// 여기 글자만 고치면 화면(Hud.jsx)과 인스타 공유 이미지(shareImage.js)에 같이 바뀐다.

// 전국 시·군 중 몇 %를 가봤는지 옆에 붙는 이름. 예: '여정', '방문율', '발도장' (2026-12-14 '정복률' → '여정')
export const VISIT_RATE_LABEL = '여정'

// 지역마다 등록하는 "기억에 남는 장소" 목록의 제목 (예전 이름: 인상적인 장소)
// 후보: "JONN's Pick", 'JONN의 발견', 'JONN 추천', '다시 갈 곳', 'JONN의 큐레이션'
export const PLACES_TITLE = "JONN's Pick"

// 로고 아래 작은 부제. 공유 그림·카톡 링크 미리보기에도 같이 쓴다.
// 짬뽕: 2026-12-16 'JONN이 먹어본 전국 짬뽕' → 'JONN의 짬뽕 맛집 지도'
export const TRAVEL_SUBTITLE = 'JONN이 다녀온 대한민국'
export const JJ_SUBTITLE = 'JONN의 짬뽕 맛집 지도'

// 서울 확대 상자(PC)·서울 팝업(휴대폰) 이름표 "서울" 옆 작은 글자. 공유 그림에도 같이 쓴다.
// 여행 모드는 구마다 별점을 따로 매기지 않아서(25개 구 = 서울 별점 색) 구 수만 적는다 (2026-12-18)
export const SEOUL_BOX_SUB = { travel: '25개 구', jj: '구별 최고 그릇' }
