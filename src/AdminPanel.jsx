import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { KEY_TO_RATING, STATUSES, STATUS_BY_KEY, statusOf } from './visitStatus.js'

// /admin 화면 위쪽 패널: 로그인 전엔 로그인 폼, 로그인 후엔 고른 지역의 상태 버튼.
// 실제로 "누가 고칠 수 있는지"는 여기가 아니라 Supabase RLS 규칙이 정한다.
export default function AdminPanel({ selected, statusMap, onSaved }) {
  const [session, setSession] = useState(undefined) // undefined = 아직 확인 중
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // 다른 지역을 고르면 이전 지역의 "저장됨" 안내는 지운다.
  useEffect(() => setMessage(''), [selected?.id])

  async function login(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: form.get('email'),
      password: form.get('password'),
    })
    setBusy(false)
    if (!error) return setMessage('')
    setMessage(
      error.code === 'invalid_credentials'
        ? '로그인 실패: 이메일 또는 비밀번호가 맞지 않아요.'
        : `로그인 실패: ${error.message}`,
    )
  }

  async function save(key) {
    const { id, label } = selected
    const rating = KEY_TO_RATING[key]
    setBusy(true)
    // .select()로 실제 바뀐 줄을 돌려받는다. RLS에 막히면 오류 없이 0줄이 오기 때문.
    const { data, error } = rating
      ? await supabase.from('visits').upsert({ region_id: id, rating }).select()
      : await supabase.from('visits').delete().eq('region_id', id).select()
    setBusy(false)
    if (error) return setMessage(`저장 실패: ${error.message}`)
    if (!data?.length) return setMessage('저장 실패: 이 계정에는 수정 권한이 없어요.')
    onSaved(id, rating)
    setMessage(`${label} → ${STATUS_BY_KEY[key].label} 저장됨`)
  }

  if (session === undefined) return null

  if (!session) {
    return (
      <form className="admin-panel" onSubmit={login}>
        <strong>관리자 로그인</strong>
        <input name="email" type="email" placeholder="이메일" aria-label="이메일" autoComplete="username" required />
        <input name="password" type="password" placeholder="비밀번호" aria-label="비밀번호" autoComplete="current-password" required />
        <button disabled={busy}>로그인</button>
        {message && <p className="admin-message" role="alert">{message}</p>}
      </form>
    )
  }

  const current = selected && statusOf(statusMap, selected.id)

  return (
    <div className="admin-panel">
      {selected ? (
        <>
          <strong>{selected.label}</strong>
          <div className="admin-buttons">
            {STATUSES.map((s) => (
              <button
                key={s.key}
                aria-pressed={s.key === current}
                disabled={busy || s.key === current}
                onClick={() => save(s.key)}
              >
                <span className="swatch" style={{ background: s.color }} />
                {s.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <span>지도에서 지역을 클릭하세요</span>
      )}
      <span className="admin-account">
        {session.user.email}
        <button onClick={() => supabase.auth.signOut()}>로그아웃</button>
      </span>
      {message && <p className="admin-message" role="status">{message}</p>}
    </div>
  )
}
