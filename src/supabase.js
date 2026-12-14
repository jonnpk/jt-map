import { createClient } from '@supabase/supabase-js'

// 주소와 공개용(anon) 키는 .env 파일(내 PC) 또는 Vercel 환경 변수(배포 사이트)에서 읽는다.
// 공개돼도 되는 키이고, 쓰기는 RLS가 막는다.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// 값이 비어 있으면(예: Vercel에 환경 변수를 안 넣음) 빈 화면 대신 안내 문구를 띄우려고 표시해 둔다.
export const supabaseConfigError =
  !url || !key ? 'Supabase 주소/키가 설정되지 않았어요. 환경 변수를 확인해 주세요.' : null

export const supabase = supabaseConfigError ? null : createClient(url, key)

// 주소 맨 앞 이름(https://<이것>.supabase.co): 관리자 안내에서 대시보드로 바로 가는 링크에 쓴다.
export const supabaseProjectRef = url ? (url.match(/^https:\/\/([^.]+)\.supabase\.co/)?.[1] ?? null) : null
