import { createClient } from '@supabase/supabase-js'

// 주소와 공개용(anon) 키는 .env 파일에서 읽는다. 공개돼도 되는 키이고, 쓰기는 RLS가 막는다.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)
