-- 짬뽕집에 "제보한 사람" 칸 (2026-12-17 JONN 결정: 제보로 지도에 오른 집은 제보자 이름을 같이 보여 준다).
-- 제보 창 "보내는 사람"에 적은 인스타 아이디·별명이 관리자 [지도에 올리기]로 이 칸에 옮겨진다. 비어 있으면 표시하지 않는다.
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮다.
alter table public.jjamppong add column if not exists tipped_by text
  check (tipped_by is null or char_length(tipped_by) <= 30);
