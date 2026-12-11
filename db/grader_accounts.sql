-- 채점용 계정 5개의 qz_profiles 행을 만든다(공고 4.2절 1번).
-- 먼저 Supabase 대시보드 Authentication → Users → Add user → Create new user 에서
-- 아래 이메일 5개를 교수님 쪽지의 비밀번호로 만들고, 「Auto Confirm User」를 켠다.
-- (비밀번호는 이 파일이나 저장소 어디에도 적지 않는다.)
-- 그다음 이 SQL을 SQL Editor에서 실행한다.
insert into public.qz_profiles (user_id, display_name, role)
select u.id, v.display_name, v.role
from auth.users u
join (values
  ('haewoong150+setter1@gmail.com', '출제자1', 'setter'),
  ('haewoong150+setter2@gmail.com', '출제자2', 'setter'),
  ('haewoong150+player1@gmail.com', '응시자1', 'player'),
  ('haewoong150+player2@gmail.com', '응시자2', 'player'),
  ('haewoong150+player3@gmail.com', '응시자3', 'player')
) as v(email, display_name, role) on lower(u.email) = v.email
on conflict (user_id) do nothing;

-- 확인: 5줄이 나와야 함
select u.email, p.display_name, p.role, u.email_confirmed_at is not null as confirmed
from public.qz_profiles p join auth.users u on u.id = p.user_id
where u.email like 'haewoong150+%' order by u.email;
