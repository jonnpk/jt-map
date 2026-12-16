-- 2026-12-16 짬뽕 기록 항목 정리 (JONN 요청)
-- 국물(빨간·하얀·굴·기타) → 대표 메뉴(해물짬뽕·차돌짬뽕·굴짬뽕·그외), 맵기·불맛·면·인생 짬뽕 칸은 뺀다.
-- 운영 DB에는 Supabase 커넥터로 이미 적용했다. 새로 만드는 DB는 jjamppong.sql 만 실행하면 된다.

-- 1) 바꾸기 전에 통째로 백업 (원래 칸 그대로 남는다)
create table if not exists public.jjamppong_backup_20261216 as table public.jjamppong;
alter table public.jjamppong_backup_20261216 enable row level security;

-- 2) 대표 메뉴 칸 추가. 메뉴를 늘리면 이 규칙과 src/jjamppong.js 의 MENUS 를 같이 고친다.
alter table public.jjamppong add column if not exists menu text
  check (menu is null or menu in ('해물짬뽕', '차돌짬뽕', '굴짬뽕', '그외'));

-- 3) 새 화면이 배포된 뒤에 옛 칸 지우기 (옛 화면은 이 칸들을 읽어서, 먼저 지우면 옛 화면이 멈춘다)
alter table public.jjamppong
  drop column if exists soup,
  drop column if exists spicy,
  drop column if exists fire,
  drop column if exists noodle,
  drop column if exists best;
