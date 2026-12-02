-- 5단계: 관리자만 방문 기록을 추가·수정·삭제할 수 있게 하는 규칙(RLS).
-- 1) 아래 '관리자이메일@example.com' 한 곳만 Supabase에 만든 관리자 계정 이메일(소문자)로 바꾼다.
-- 2) Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 한다. 여러 번 실행해도 괜찮다.
-- (schema.sql은 임시 데이터를 다시 덮어쓰므로 다시 실행하지 않는다.)

-- "지금 로그인한 사람이 관리자인가?"를 대답하는 함수. 관리자 이메일은 여기 한 곳에만 적는다.
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = lower('관리자이메일@example.com')
$$;

drop policy if exists "관리자만 추가" on public.visits;
create policy "관리자만 추가" on public.visits for insert to authenticated
  with check (public.is_admin());

drop policy if exists "관리자만 수정" on public.visits;
create policy "관리자만 수정" on public.visits for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "관리자만 삭제" on public.visits;
create policy "관리자만 삭제" on public.visits for delete to authenticated
  using (public.is_admin());
