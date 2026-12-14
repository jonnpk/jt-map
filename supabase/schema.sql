-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 한다.

-- 가본 지역만 한 줄씩 저장한다. 표에 없는 지역 = 안 가봄.
create table if not exists public.visits (
  region_id text primary key,           -- public/korea-sigun.json 의 id
  -- 별점 0.5 ~ 5, 0.5 단위 (2026-12-14 상·중·하에서 바뀜, 옮기는 SQL은 stars.sql)
  rating numeric(2, 1) not null check (rating between 0.5 and 5 and rating * 2 = trunc(rating * 2))
);

-- RLS: 누구나 조회만 가능. 수정 규칙은 admin-policies.sql 에 있다.
alter table public.visits enable row level security;

drop policy if exists "누구나 조회" on public.visits;
create policy "누구나 조회" on public.visits for select using (true);

-- 3단계에서 쓰던 임시 데이터 (별점으로 옮긴 값)
insert into public.visits (region_id, rating) values
  ('11000', 4.5), -- 서울
  ('26000', 4.5), -- 부산
  ('27000', 3.0), -- 대구
  ('28000', 3.0), -- 인천
  ('29000', 1.5), -- 광주
  ('30000', 3.0), -- 대전
  ('41110', 3.0), -- 수원시
  ('41820', 4.5), -- 가평군
  ('51150', 4.5), -- 강릉시
  ('51210', 4.5), -- 속초시
  ('51820', 1.5), -- 강원 고성군
  ('51760', 3.0), -- 평창군
  ('43110', 1.5), -- 청주시
  ('43800', 4.5), -- 단양군
  ('44130', 1.5), -- 천안시
  ('52110', 4.5), -- 전주시
  ('12130', 4.5), -- 여수시
  ('12150', 3.0), -- 순천시
  ('47130', 4.5), -- 경주시
  ('47110', 1.5), -- 포항시
  ('48220', 3.0), -- 통영시
  ('48310', 3.0), -- 거제시
  ('50110', 4.5), -- 제주시
  ('50130', 4.5)  -- 서귀포시
on conflict (region_id) do update set rating = excluded.rating;
