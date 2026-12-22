import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { starText, starsOf } from './visitStatus.js'
import StarPicker from './StarPicker.jsx'
import AdminPlaces from './AdminPlaces.jsx'
import SharePanel from './SharePanel.jsx'
import AdminJjamppong from './AdminJjamppong.jsx'
import { GU_REGIONS, SEOUL_ID } from './seoulGu.js'
import AdminTips from './AdminTips.jsx'
import AdminSheet from './AdminSheet.jsx'

// /admin 화면의 편집 패널 (PC: 오른쪽 아래 카드, 휴대폰: 아래쪽에 붙은 판, 쓸어내려 접을 수 있음 — AdminSheet.jsx).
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
  allShops, // 짬뽕집 전체 목록 (짬뽕 스토리 영상의 메뉴별 이름표)
  allPlaces = [], // 장소 전체 목록 (여행 모드 서울 구 단추 옆 장소 수)
  phone = false, // 휴대폰 폭: 판을 쓸어내려 접을 수 있다
  folded = false,
  onFold,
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

  // ── 제보함 (src/AdminTips.jsx · supabase/jj-tips.sql): 짬뽕 모드 = 맛집 제보, 여행 모드 = 장소 추천 ──
  // allTips: null = 불러오는 중, 'error' = 못 불러옴, 배열 = 두 종류 제보 쪽지 전부 (kind 'jj' | 'travel')
  const [allTips, setAllTips] = useState(null)
  const kind = jj ? 'jj' : 'travel'
  const tips = Array.isArray(allTips) ? sortTips(allTips.filter((t) => (t.kind ?? 'jj') === kind)) : allTips
  const setTips = setAllTips
  // tipDraft: [지도에 올리기]를 누른 제보. 지역을 고르면 짬뽕집 입력 칸이 이 내용으로 채워진다
  const [tipDraft, setTipDraft] = useState(null)
  const loggedIn = !!session
  useEffect(() => {
    if (!loggedIn) return
    supabase
      .from('jj_tips')
      .select('id, kind, naver_url, name, region_id, menu, category, memo, sender, status, created_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          console.warn('제보함을 불러오지 못했어요:', error.message)
          return setTips('error')
        }
        setTips(data)
      })
  }, [loggedIn])

  // 모드를 바꾸면 올리던 제보는 내려놓는다 (짬뽕 제보를 여행 장소로 올리지 않게)
  useEffect(() => setTipDraft(null), [jj])

  // 지역을 골랐다가 다시 "아무 지역도 안 고름"으로 돌아오면 올리던 제보는 내려놓는다
  const prevSelected = useRef(selected)
  useEffect(() => {
    if (prevSelected.current && !selected) setTipDraft(null)
    prevSelected.current = selected
  }, [selected])

  function pickTip(tip) {
    setTipDraft(tip)
    const region = regions?.find((r) => r.id === tip.region_id)
    if (region) onSelect(region)
    else setMessage(`'${tip.name}'을(를) 올릴 지역을 지도나 위 검색칸에서 고르세요.`)
  }

  async function toggleLater(tip) {
    const status = tip.status === 'new' ? 'later' : 'new'
    setBusy(true)
    const { data, error } = await supabase.from('jj_tips').update({ status }).eq('id', tip.id).select()
    setBusy(false)
    if (error || !data?.length) return setMessage(`바꾸지 못했어요: ${error?.message ?? '권한 없음'}`)
    setTips((list) => list.map((t) => (t.id === tip.id ? data[0] : t)))
  }

  async function removeTip(tip, quiet = false) {
    setBusy(true)
    const { data, error } = await supabase.from('jj_tips').delete().eq('id', tip.id).select()
    setBusy(false)
    if (error || !data?.length) return setMessage(`제보를 지우지 못했어요: ${error?.message ?? '권한 없음'}`)
    setTips((list) => (Array.isArray(list) ? list.filter((t) => t.id !== tip.id) : list))
    if (!quiet) setMessage(`제보 '${tip.name}' 지움`)
  }

  // 제보로 채운 짬뽕집을 지도에 추가했으면 그 쪽지는 제보함에서 지운다
  function tipUsed(tip) {
    setTipDraft(null)
    removeTip(tip, true)
  }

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
    <AdminSheet
      ref={ref}
      phone={phone}
      folded={folded}
      onFold={onFold}
      label={selected ? `${selected.label} 편집 열기` : tipDraft ? `'${tipDraft.name}' 올릴 지역을 고르세요` : '지도에서 지역을 고르세요'}
    >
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
            <SeoulGuPicker items={shops} onSelect={onSelect} />
          ) : jj ? (
            <AdminJjamppong region={selected} shops={shops} onChange={onShopsChange} draft={tipDraft} onDraftUsed={tipUsed} />
          ) : (
            <>
          {/* 여행 모드 서울 구: 별점은 서울 하나라서(2026-12-18 JONN) 구는 장소만 적는다 */}
          {selected.gu ? (
            <span className="admin-hint">구는 별점 없이 장소만 기록해요 (별점은 서울에서)</span>
          ) : (
            <div className="admin-stars">
              <StarPicker value={current} disabled={busy} onPick={save} />
              <button className="admin-none" disabled={busy || !current} aria-pressed={!current} onClick={() => save(0)}>
                안 가봄
              </button>
            </div>
          )}
          {selected.id === SEOUL_ID && (
            <SeoulGuPicker items={allPlaces} onSelect={onSelect} hint="장소는 구를 골라서 기록해요" />
          )}
          <AdminPlaces region={selected} places={places} onChange={onPlacesChange} draft={tipDraft} onDraftUsed={tipUsed} />
            </>
          )}
        </>
      ) : (
        <>
          {tipDraft && (
            <p className="admin-tip-draft">
              제보 '{tipDraft.name}' 올릴 지역을 고르세요
              <button type="button" onClick={() => setTipDraft(null)}>
                취소
              </button>
            </p>
          )}
          <AdminTips kind={kind} tips={tips} regions={regions} busy={busy} onUse={pickTip} onToggleLater={toggleLater} onRemove={removeTip} />
          <span className="admin-hint">{jj ? '짬뽕집을 기록할 지역을 고르세요' : '지도에서 지역을 고르세요'}</span>
          {/* 지역을 고르지 않았을 때만: 지금 지도를 인스타용 이미지로 (짬뽕 모드면 짬뽕 지도) */}
          <SharePanel starMap={starMap} mode={jj ? 'jj' : 'travel'} shops={shopCount} shopList={allShops} />
        </>
      )}
      <span className="admin-account">
        {session.user.email}
        <button onClick={() => supabase.auth.signOut()}>로그아웃</button>
      </span>
      {message && <p className="admin-message" role="status">{message}</p>}
    </AdminSheet>
  )
}

// "서울"을 고르면: 서울 짬뽕집(짬뽕 모드)·장소(여행 모드)는 구마다 기록하니까 구를 고른다 (src/seoulGu.js).
// 지도 옆 서울 상자에서 구를 바로 눌러도 된다. 단추 옆 숫자 = 그 구에 기록한 짬뽕집(장소) 수.
function SeoulGuPicker({ items, onSelect, hint = '서울은 구를 골라서 기록해요' }) {
  const count = new Map()
  for (const s of items) count.set(s.region_id, (count.get(s.region_id) ?? 0) + 1)
  return (
    <div className="admin-gu">
      <span className="admin-hint">{hint}</span>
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

// 제보 순서: 새 제보 먼저, 그다음 "먹어볼 곳". 같은 묶음 안에서는 최근 것 먼저.
function sortTips(list) {
  return [...list].sort((a, b) => (a.status === b.status ? b.created_at.localeCompare(a.created_at) : a.status === 'new' ? -1 : 1))
}
