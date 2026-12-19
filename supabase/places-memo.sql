-- 장소(JONN's Pick)에 "한 줄 평" 칸 (2026-12-19 JONN 요청, 짬뽕집 memo 와 같은 40자, 없어도 됨).
-- 전국 시·군 장소와 서울 구 장소 모두 이 칸을 쓴다.
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮다. (운영 DB에는 2026-12-19 적용함)
alter table public.places add column if not exists memo text
  check (memo is null or char_length(memo) <= 40);
