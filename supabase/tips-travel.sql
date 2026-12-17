-- 여행 모드 "여기 가 보세요!" 장소 추천 (2026-12-17 JONN 요청): 짬뽕 맛집 제보함(jj_tips)을 같이 쓴다.
-- 비유: 건의함은 하나, 쪽지 맨 위에 "짬뽕" / "여행" 도장을 찍어 구분한다.
--  - kind: 'jj' = 짬뽕 맛집 제보, 'travel' = 여행 장소 추천 (예전 제보는 모두 'jj')
--  - category: 여행 추천의 분류 (places 표와 같은 값: 관광지·전시·식당·카페·상점)
--  - 같은 가게(같은 링크)는 같은 종류 안에서만 한 번 (짬뽕집이 여행 추천으로도 올 수 있게)
-- places 표에도 "제보한 사람" 칸을 더한다 (짬뽕집 tipped_by 와 같다: "🙌 @아이디 제보").
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮다.

alter table public.jj_tips add column if not exists kind text not null default 'jj'
  check (kind in ('jj', 'travel'));
alter table public.jj_tips add column if not exists category text
  check (category is null or category in ('관광지', '전시', '식당', '카페', '상점'));

drop index if exists public.jj_tips_naver_url_key;
create unique index if not exists jj_tips_kind_naver_url_key on public.jj_tips (kind, naver_url);

alter table public.places add column if not exists tipped_by text
  check (tipped_by is null or char_length(tipped_by) <= 30);
