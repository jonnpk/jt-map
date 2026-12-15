-- 7단계: 지역마다 "인상적인 장소"를 여러 개 저장하는 표.
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 한다. 여러 번 실행해도 괜찮다.
-- (관리자 판정 함수 public.is_admin() 은 admin-policies.sql 에서 이미 만들어 둔 것을 그대로 쓴다.)

create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  region_id text not null,                          -- public/korea-sigun.json 의 id (visits 표와 같은 번호)
  name text not null check (char_length(name) between 1 and 60),
  category text not null check (category in ('유적지', '관광지', '전시', '식당', '카페')),
  naver_url text check (naver_url is null or naver_url ~ '^https://'),  -- 네이버 지도 링크 (없어도 됨)
  created_at timestamptz not null default now()     -- 등록한 순서대로 보여주려고 기록
);

-- 지역별로 빨리 찾기 위한 색인(책 뒤의 찾아보기 같은 것)
create index if not exists places_region_id_idx on public.places (region_id);

-- 웹사이트(공개 키)에서 이 표를 쓸 수 있게 허락. 실제로 "누가 무엇을"은 아래 RLS 규칙이 정한다.
grant select on public.places to anon, authenticated;
grant insert, update, delete on public.places to authenticated;

-- RLS: 조회는 누구나, 추가·수정·삭제는 관리자만.
alter table public.places enable row level security;

drop policy if exists "누구나 조회" on public.places;
create policy "누구나 조회" on public.places for select using (true);

drop policy if exists "관리자만 추가" on public.places;
create policy "관리자만 추가" on public.places for insert to authenticated
  with check (public.is_admin());

drop policy if exists "관리자만 수정" on public.places;
create policy "관리자만 수정" on public.places for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "관리자만 삭제" on public.places;
create policy "관리자만 삭제" on public.places for delete to authenticated
  using (public.is_admin());
