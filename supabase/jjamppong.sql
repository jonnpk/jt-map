-- 짬뽕 모드: 지역마다 먹어 본 짬뽕집을 기록하는 표 (2026-12-15).
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 한다. 여러 번 실행해도 괜찮다.
-- 관리자 판정 함수 public.is_admin() 은 admin-policies.sql 에서 만든 것을 그대로 쓴다.
-- 한 줄 = 짬뽕집 한 곳. 지도 색은 그 지역 짬뽕집들 중 가장 높은 score (화면이 계산한다).

create table if not exists public.jjamppong (
  id uuid primary key default gen_random_uuid(),
  region_id text not null,                          -- public/korea-sigun.json 의 id (visits·places 표와 같은 번호)
  name text not null check (char_length(name) between 1 and 60),       -- 가게 이름
  score numeric(2,1) not null check (score between 0.5 and 5 and score * 2 = floor(score * 2)),  -- 종합 점수 0.5 ~ 5 (0.5 단위)
  soup text check (soup is null or soup in ('빨간', '하얀', '굴', '기타')),  -- 국물 (없어도 됨)
  spicy smallint check (spicy is null or spicy between 1 and 5),       -- 맵기: 고추 1 ~ 5개 (없어도 됨)
  fire numeric(2,1) check (fire is null or (fire between 0.5 and 5 and fire * 2 = floor(fire * 2))),        -- 불맛 (없어도 됨)
  noodle numeric(2,1) check (noodle is null or (noodle between 0.5 and 5 and noodle * 2 = floor(noodle * 2))), -- 면 (없어도 됨)
  best boolean not null default false,              -- 인생 짬뽕 (왕관)
  memo text check (memo is null or char_length(memo) <= 40),           -- 한 줄 평 (없어도 됨)
  naver_url text check (naver_url is null or naver_url ~ '^https://'), -- 네이버 지도 링크 (없어도 됨)
  created_at timestamptz not null default now()
);

-- 지역별로 빨리 찾기 위한 색인(책 뒤의 찾아보기 같은 것)
create index if not exists jjamppong_region_id_idx on public.jjamppong (region_id);

-- 웹사이트(공개 키)에서 이 표를 쓸 수 있게 허락. 실제로 "누가 무엇을"은 아래 RLS 규칙이 정한다.
grant select on public.jjamppong to anon, authenticated;
grant insert, update, delete on public.jjamppong to authenticated;

-- RLS: 조회는 누구나, 추가·수정·삭제는 관리자만 (places 표와 같다).
alter table public.jjamppong enable row level security;

drop policy if exists "누구나 조회" on public.jjamppong;
create policy "누구나 조회" on public.jjamppong for select using (true);

drop policy if exists "관리자만 추가" on public.jjamppong;
create policy "관리자만 추가" on public.jjamppong for insert to authenticated
  with check (public.is_admin());

drop policy if exists "관리자만 수정" on public.jjamppong;
create policy "관리자만 수정" on public.jjamppong for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "관리자만 삭제" on public.jjamppong;
create policy "관리자만 삭제" on public.jjamppong for delete to authenticated
  using (public.is_admin());
