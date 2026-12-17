-- 제보·추천의 네이버 지도 링크를 "선택"으로 (2026-12-17 JONN 요청).
-- 비유: 쪽지에 가게 주소(링크)를 안 적어도 넣을 수 있게 건의함 규칙을 바꾼다.
--  - 링크 칸은 비워도 된다 (null). 적었다면 예전처럼 네이버 주소만, 300자까지.
--  - 같은 링크 한 번만 규칙(jj_tips_kind_naver_url_key)은 그대로: 빈칸끼리는 겹쳐도 괜찮다 (Postgres는 null을 서로 다르게 본다).
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮다.

alter table public.jj_tips alter column naver_url drop not null;
alter table public.jj_tips drop constraint if exists jj_tips_naver_url_check;
alter table public.jj_tips add constraint jj_tips_naver_url_check check (
  naver_url is null
  or (char_length(naver_url) <= 300 and naver_url ~ '^https://(naver\.me|naver\.com|[a-z0-9.-]+\.naver\.com)/')
);
