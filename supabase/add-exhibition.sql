-- 2026-12-15: 장소 분류에 "전시"(박물관·미술관·갤러리)를 추가한다. (같은 날 유적지를 없앤 최신 규칙은 merge-heritage.sql)
-- 2026-12-15에 Supabase 커넥터로 이미 실행함. 새 DB를 만들 때만 SQL Editor 에 붙여넣고 Run 한다. 여러 번 실행해도 괜찮다.
-- 이미 저장된 장소는 하나도 바뀌지 않는다. "들어갈 수 있는 분류 목록"에 전시 한 칸만 늘린다.

alter table public.places drop constraint if exists places_category_check;
alter table public.places add constraint places_category_check
  check (category in ('유적지', '관광지', '전시', '식당', '카페'));
