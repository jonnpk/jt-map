-- 2026-12-16 대표 메뉴 '그외' → '짬뽕순두부' (JONN 요청)
-- 운영 DB에는 Supabase 커넥터로 이미 적용했다. 새로 만드는 DB는 jjamppong.sql 만 실행하면 된다.
-- 옮긴 기록: '그외'였던 가게 1곳 (소담 짬뽕순두부)

alter table public.jjamppong drop constraint if exists jjamppong_menu_check;
update public.jjamppong set menu = '짬뽕순두부' where menu = '그외';
alter table public.jjamppong add constraint jjamppong_menu_check
  check (menu is null or menu in ('해물짬뽕', '차돌짬뽕', '굴짬뽕', '짬뽕순두부'));
