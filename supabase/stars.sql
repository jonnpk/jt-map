-- 별점으로 바꾸기: 만족도 상·중·하(rating 1·2·3) → 별점 0.5 ~ 5점 (0.5점 단위)
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 한다. 한 번만 실행한다.
--
-- 바꾸는 규칙: 하(1) → 1.5점 / 중(2) → 3점 / 상(3) → 4.5점 (JONN이 2026-12-14에 고름)
-- 혹시 몰라 바꾸기 전 기록을 visits_backup_20261214 표에 그대로 복사해 둔다.

begin;

-- 1) 백업: 지금 방문 기록을 통째로 복사 (외부에서는 못 읽게 RLS만 켜 두고 규칙은 안 만든다)
create table if not exists public.visits_backup_20261214 as table public.visits;
alter table public.visits_backup_20261214 enable row level security;

-- 2) 이미 별점으로 바뀐 표라면 아무것도 하지 않는다 (실수로 두 번 실행해도 안전하게)
do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'visits' and column_name = 'rating') = 'smallint' then
    -- 예전 규칙(1~3만 허용)을 지우고
    alter table public.visits drop constraint if exists visits_rating_check;
    -- 칸 종류를 "소수 한 자리 숫자"로 바꾸면서 값도 별점으로 옮긴다
    alter table public.visits
      alter column rating type numeric(2, 1)
      using (case rating when 1 then 1.5 when 2 then 3.0 when 3 then 4.5 end);
    -- 새 규칙: 0.5 ~ 5, 0.5 단위만 허용
    alter table public.visits add constraint visits_rating_check
      check (rating between 0.5 and 5 and rating * 2 = trunc(rating * 2));
  end if;
end $$;

commit;

-- 확인용: 별점별로 몇 곳인지
select rating, count(*) from public.visits group by rating order by rating;
