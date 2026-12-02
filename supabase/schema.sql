-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 한다.

-- 가본 지역만 한 줄씩 저장한다. 표에 없는 지역 = 안 가봄.
create table if not exists public.visits (
  region_id text primary key,           -- public/korea-sigun.json 의 id
  rating smallint not null check (rating between 1 and 3)  -- 1=하, 2=중, 3=상
);

-- RLS: 누구나 조회만 가능. 수정 규칙은 admin-policies.sql 에 있다.
alter table public.visits enable row level security;

drop policy if exists "누구나 조회" on public.visits;
create policy "누구나 조회" on public.visits for select using (true);

-- 3단계에서 쓰던 임시 데이터
insert into public.visits (region_id, rating) values
  ('11000', 3), -- 서울
  ('26000', 3), -- 부산
  ('27000', 2), -- 대구
  ('28000', 2), -- 인천
  ('29000', 1), -- 광주
  ('30000', 2), -- 대전
  ('41110', 2), -- 수원시
  ('41820', 3), -- 가평군
  ('51150', 3), -- 강릉시
  ('51210', 3), -- 속초시
  ('51820', 1), -- 강원 고성군
  ('51760', 2), -- 평창군
  ('43110', 1), -- 청주시
  ('43800', 3), -- 단양군
  ('44130', 1), -- 천안시
  ('52110', 3), -- 전주시
  ('12130', 3), -- 여수시
  ('12150', 2), -- 순천시
  ('47130', 3), -- 경주시
  ('47110', 1), -- 포항시
  ('48220', 2), -- 통영시
  ('48310', 2), -- 거제시
  ('50110', 3), -- 제주시
  ('50130', 3)  -- 서귀포시
on conflict (region_id) do update set rating = excluded.rating;
