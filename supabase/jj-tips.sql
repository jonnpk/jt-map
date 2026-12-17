-- 짬뽕 맛집 제보함 (2026-12-16): 방문자 누구나(로그인 없이) "지도에 없는 짬뽕 맛집"을 알려 주는 표.
-- 비유: 가게 앞 건의함. 누구나 쪽지를 넣을 수는 있지만, 열어 보는 열쇠는 JONN(관리자)만 갖고 있다.
-- 제보는 지도에 바로 올라가지 않는다. JONN이 먹어 보고 관리자 화면 "제보함"에서 [지도에 올리기]를 누르면
-- jjamppong 표에 짬뽕집으로 들어가고, 그 제보 쪽지는 지워진다.
--
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 한다. 여러 번 실행해도 괜찮다.
-- 관리자 판정 함수 public.is_admin() 은 admin-policies.sql 에서 만든 것을 그대로 쓴다.

create table if not exists public.jj_tips (
  id uuid primary key default gen_random_uuid(),
  -- 네이버 지도 링크 (꼭): naver.me 또는 *.naver.com 주소만
  naver_url text not null check (
    char_length(naver_url) <= 300 and naver_url ~ '^https://(naver\.me|naver\.com|[a-z0-9.-]+\.naver\.com)/'
  ),
  name text not null check (char_length(name) between 1 and 60),        -- 가게 이름 (꼭)
  region_id text check (region_id is null or region_id ~ '^[0-9]{5}$'), -- 지역 카드에서 제보했으면 그 지역 번호
  menu text check (menu is null or char_length(menu) <= 10),           -- 대표 메뉴 (선택, 화면 MENUS 중 하나)
  memo text check (memo is null or char_length(memo) <= 60),           -- 추천 한마디 (선택)
  sender text check (sender is null or char_length(sender) <= 30),     -- 보내는 사람: 인스타 아이디나 별명 (선택)
  status text not null default 'new' check (status in ('new', 'later')), -- new = 새 제보, later = "먹어 볼 곳"으로 보관
  created_at timestamptz not null default now()
);

-- 같은 가게(같은 링크)는 한 번만: 두 번째 제보는 "이미 제보된 가게"로 막힌다
create unique index if not exists jj_tips_naver_url_key on public.jj_tips (naver_url);

-- 공개 키(anon)는 넣기만 할 수 있다. 읽기·고치기·지우기는 로그인한 관리자만 (아래 RLS 규칙).
-- Supabase는 새 표에 anon 권한을 기본으로 다 주므로, 넣기 말고는 먼저 거둬들인다 (RLS와 겹쳐 두 겹으로 잠금)
revoke select, update, delete, truncate, references, trigger on public.jj_tips from anon;
grant insert on public.jj_tips to anon, authenticated;
grant select, update, delete on public.jj_tips to authenticated;

alter table public.jj_tips enable row level security;

drop policy if exists "누구나 제보" on public.jj_tips;
create policy "누구나 제보" on public.jj_tips for insert to anon, authenticated
  with check (status = 'new');

drop policy if exists "관리자만 조회" on public.jj_tips;
create policy "관리자만 조회" on public.jj_tips for select to authenticated
  using (public.is_admin());

drop policy if exists "관리자만 수정" on public.jj_tips;
create policy "관리자만 수정" on public.jj_tips for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "관리자만 삭제" on public.jj_tips;
create policy "관리자만 삭제" on public.jj_tips for delete to authenticated
  using (public.is_admin());

-- 장난 막기 문지기: 쪽지가 들어오기 직전에 한 번 확인한다.
--  - 한 시간에 들어온 제보가 20개를 넘으면 잠깐 받지 않는다 (누가 마구 보내는 경우)
--  - 아직 안 읽은 새 제보가 300개 쌓이면 더 받지 않는다 (DB가 가득 차지 않게)
--  - 보낸 시각·상태는 보내는 사람이 정할 수 없게 여기서 다시 적는다
-- security definer: 방문자는 표를 읽을 수 없지만, 이 문지기 함수는 개수를 셀 수 있게 표 주인 권한으로 돈다.
create or replace function public.jj_tips_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.jj_tips where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'too_many_tips' using errcode = 'P0001';
  end if;
  if (select count(*) from public.jj_tips where status = 'new') >= 300 then
    raise exception 'tips_full' using errcode = 'P0001';
  end if;
  new.created_at := now();
  new.status := 'new';
  return new;
end;
$$;

drop trigger if exists jj_tips_guard on public.jj_tips;
create trigger jj_tips_guard before insert on public.jj_tips
  for each row execute function public.jj_tips_guard();
