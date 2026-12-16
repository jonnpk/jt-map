-- 2026-12-16 짬뽕 점수: 별 0.5 ~ 5 → 그릇 1 ~ 3개 (JONN 결정)
-- 지도에 올라가는 집이 다 별 4개 이상이라 별 5개로는 차이가 안 보여서. 미쉐린 별처럼 지도에 오른 것 자체가 맛집.
-- 운영 DB에는 Supabase 커넥터로 이미 적용했다. 새로 만드는 DB는 jjamppong.sql 만 실행하면 된다.

-- 1) 바꾸기 전에 통째로 백업 (별점 그대로 남는다)
create table if not exists public.jjamppong_backup_20261216b as table public.jjamppong;
alter table public.jjamppong_backup_20261216b enable row level security;

-- 2) 그릇 칸 추가 + 옮기기: 5점 = 그릇 3, 4.5점 = 그릇 2, 4점 이하 = 그릇 1
alter table public.jjamppong add column if not exists bowls smallint check (bowls is null or bowls between 1 and 3);
update public.jjamppong set bowls = case when score >= 5 then 3 when score >= 4.5 then 2 else 1 end where bowls is null;
alter table public.jjamppong alter column score drop not null;

-- 3) 새 화면이 배포된 뒤: 그 사이 옛 화면으로 적은 집도 옮기고, 별점 칸을 지우고, 그릇을 꼭 적게
update public.jjamppong set bowls = case when score >= 5 then 3 when score >= 4.5 then 2 else 1 end where bowls is null;
alter table public.jjamppong drop column if exists score;
alter table public.jjamppong alter column bowls set not null;
