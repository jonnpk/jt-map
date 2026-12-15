-- 2026-12-15: "유적지" 분류를 없애고 관광지로 합치고, "상점" 분류를 새로 넣는다. (2026-12-15에 Supabase 커넥터로 이미 실행함)
-- 새 DB를 만들 때만 SQL Editor 에 붙여넣고 Run 한다. 여러 번 실행해도 괜찮다.

-- 1) 옮기기 전에 유적지 장소들을 백업 표에 복사해 둔다 (실수했을 때 되돌릴 수 있게). 웹사이트에서는 못 읽는다.
create table if not exists public.places_backup_20261215 as select * from public.places where category = '유적지';
revoke all on public.places_backup_20261215 from anon, authenticated;
alter table public.places_backup_20261215 enable row level security;

-- 2) 유적지 → 관광지
update public.places set category = '관광지' where category = '유적지';

-- 3) 앞으로 들어갈 수 있는 분류 목록에서 유적지를 빼고 상점을 넣는다.
alter table public.places drop constraint if exists places_category_check;
alter table public.places add constraint places_category_check
  check (category in ('관광지', '전시', '식당', '카페', '상점'));
