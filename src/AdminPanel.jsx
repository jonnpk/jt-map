import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { starText, starsOf } from './visitStatus.js'
import StarPicker from './StarPicker.jsx'
import AdminPlaces from './AdminPlaces.jsx'
import SharePanel from './SharePanel.jsx'
import AdminJjamppong from './AdminJjamppong.jsx'
import { GU_REGIONS, SEOUL_ID } from './seoulGu.js'

// /admin 화면의 편집 패널 (PC: 오른쪽 아래 카드, 휴대폰: 아래쪽에 붙은 판).
// 로그인 전엔 로그인 폼, 로그인 후엔 지역 고르기 + 별점 + 인상적인 장소.
// 실제로 "누가 고칠 수 있는지"는 여기가 아니라 Supabase RLS 규칙이 정한다.
// ref: 휴대폰에서 이 판이 화면 아래를 얼마나 가리는지 App이 재려고 붙인다.
export default function AdminPanel({
  selected,
  regions,
  onSelect,
  starMap,
  onSaved,
  places,
  onPlacesChange,
  jj = false, // 짬뽕 모드: 별점·장소 대신 짬뽕집 편집
  shops,
  onShopsChange,
  shopCount = 0, // 기록한 짬뽕집 전체 수 (짬뽕 모드 공유 이미지 글자)
  ref,
}) {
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

  // rating: 0.5 ~ 5 (별점), 0 이면 안 가봄 = DB에서 그 줄을 지운다
  async function save(rating) {
    const { id, label } = selected
    setBusy(true)
    // .select()로 실제 바뀐 줄을 돌려받는다. RLS에 막히면 오류 없이 0줄이 오기 때문.
    const { data, error } = rating
      ? await supabase.from('visits').upsert({ region_id: id, rating }).select()
      : await supabase.from('visits').delete().eq('region_id', id).select()
    setBusy(false)
    if (error) return setMessage(`저장 실패: ${error.message}`)
    if (!data?.length) return setMessage('저장 실패: 이 계정에는 수정 권한이 없어요.')
    onSaved(id, rating)
    setMessage(`${label} → ${rating ? `별 ${starText(rating)}점` : '안 가봄'} 저장됨`)
  }

  if (session === undefined) return null

  if (!session) {
    return (
      <form ref={ref} className="admin-panel" onSubmit={login}>
        <strong>관리자 로그인</strong>
        <input name="email" type="email" placeholder="이메일" aria-label="이메일" autoComplete="username" required />
        <input name="password" type="password" placeholder="비밀번호" aria-label="비밀번호" autoComplete="current-password" required />
        <button disabled={busy}>로그인</button>
        {message && <p className="admin-message" role="alert">{message}</p>}
      </form>
    )
  }

  const current = selected ? starsOf(starMap, selected.id) : 0

  // 이름으로 지역 고르기: 지도에서 누르기 어려운 작은 도시(과천, 군포 등)도 쉽게 고를 수 있다.
  function pickByName(e) {
    const found = regions?.find((r) => r.label === e.target.value.trim())
    if (found) {
      onSelect(found)
      e.target.value = ''
    }
  }

  return (
    <div ref={ref} className="admin-panel">
      <input
        className="admin-search"
        list="region-names"
        placeholder="지역 이름으로 찾기"
        aria-label="지역 이름으로 찾기"
        onChange={pickByName}
      />
      <datalist id="region-names">
        {regions?.map((r) => (
          <option key={r.id} value={r.label} />
        ))}
      </datalist>
      {selected ? (
        <>
          <strong className="admin-region">{selected.label}</strong>
          {jj && selected.id === SEOUL_ID ? (
            <SeoulGuPicker shops={shops} onSelect={onSelect} />
          ) : jj ? (
            <AdminJjamppong region={selected} shops={shops} onChange={onShopsChange} />
          ) : (
            <>
          <div className="admin-stars">
            <StarPicker value={current} disabled={busy} onPick={save} />
            <button className="admin-none" disabled={busy || !current} aria-pressed={!current} onClick={() => save(0)}>
              안 가봄
            </button>
          </div>
          <AdminPlaces region={selected} places={places} onChange={onPlacesChange} />
            </>
          )}
        </>
      ) : (
        <>
          <span className="admin-hint">{jj ? '짬뽕집을 기록할 지역을 고르세요' : '지도에서 지역을 고르세요'}</span>
          {/* 지역을 고르지 않았을 때만: 지금 지도를 인스타용 이미지로 (짬뽕 모드면 짬뽕 지도) */}
          <SharePanel starMap={starMap} mode={jj ? 'jj' : 'travel'} shops={shopCount} />
        </>
      )}
      <span className="admin-account">
        {session.user.email}
        <button onClick={() => supabase.auth.signOut()}>로그아웃</button>
      </span>
      {message && <p className="admin-message" role="status">{message}</p>}
    </div>
  )
}

// 짬뽕 모드에서 "서울"을 고르면: 서울 짬뽕집은 구마다 기록하니까 구를 먼저 고른다 (src/seoulGu.js).
// 지도 오른쪽(또는 서해 쪽) 서울 상자에서 구를 바로 눌러도 된다. 단추 옆 숫자 = 그 구에 기록한 짬뽕집 수.
function SeoulGuPicker({ shops, onSelect }) {
  const count = new Map()
  for (const s of shops) count.set(s.region_id, (count.get(s.region_id) ?? 0) + 1)
  return (
    <div className="admin-gu">
      <span className="admin-hint">서울은 구를 골라서 기록해요</span>
      <div className="admin-gu-grid">
        {GU_REGIONS.map((g) => (
          <button key={g.id} type="button" onClick={() => onSelect(g)}>
            {g.name}
            {count.get(g.id) > 0 && <b>{count.get(g.id)}</b>}
          </button>
        ))}
      </div>
    </div>
  )
}
