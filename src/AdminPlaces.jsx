import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { CATEGORIES, CATEGORY_COLORS, categoryLabel, cleanNaverUrl } from './places.js'
import { CategoryCounts, PlaceMemo, PlaceName, PlaceTag, usePages } from './PlaceBits.jsx'
import { PLACES_TITLE } from './texts.js'

const EMPTY = { name: '', category: CATEGORIES[0], link: '', memo: '', tipper: '' }

// /admin 에서 고른 지역의 장소(JONN's Pick)를 추가·수정·삭제하는 칸 (AdminPanel 안에 들어간다).
// 저장에 성공하면 onChange(바꾸는 함수)로 App의 장소 목록도 바로 고친다.
// draft: 여행 추천함에서 [JONN's Pick에 올리기]를 누른 추천 (src/AdminTips.jsx). 있으면 입력 칸을 그 내용으로 채우고,
//        추가에 성공하면 onDraftUsed(추천)로 알려서 추천함에서 그 쪽지를 지운다.
export default function AdminPlaces({ region, places, onChange, draft = null, onDraftUsed }) {
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null) // 고치는 중인 장소 (null이면 새로 추가)
  const [confirmId, setConfirmId] = useState(null) // "한 번 더 누르면 삭제" 상태인 장소
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  // 다른 지역을 고르면 입력칸과 안내를 비운다.
  const [fromTip, setFromTip] = useState(null) // 지금 입력 칸이 채워진 추천 (null = 직접 입력)

  useEffect(() => {
    setForm(EMPTY)
    setEditingId(null)
    setConfirmId(null)
    setMessage('')
    setFromTip(null)
  }, [region.id])

  // 추천함에서 가져온 내용으로 채우기 (위 지역 초기화 다음에 돌아야 해서 이 순서)
  useEffect(() => {
    if (!draft) return
    setForm({
      ...EMPTY,
      name: draft.name,
      link: draft.naver_url ?? '',
      category: CATEGORIES.includes(draft.category) ? draft.category : CATEGORIES[0],
      tipper: draft.sender ?? '',
    })
    setEditingId(null)
    setFromTip(draft)
    setMessage(`추천 '${draft.name}' 내용을 채웠어요. 분류를 확인하고 추가하세요.`)
  }, [draft])

  const { shown, pager, goTo } = usePages(places, region.id)

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  function startEdit(p) {
    setFromTip(null)
    setEditingId(p.id)
    setConfirmId(null)
    setMessage('')
    setForm({ name: p.name, category: p.category, link: p.naver_url ?? '', memo: p.memo ?? '', tipper: p.tipped_by ?? '' })
  }

  function cancelEdit() {
    setFromTip(null)
    setEditingId(null)
    setForm(EMPTY)
    setMessage('')
  }

  async function submit(e) {
    e.preventDefault()
    const name = form.name.trim()
    const naver_url = cleanNaverUrl(form.link)
    if (!name) return setMessage('장소 이름을 적어주세요.')
    if (naver_url === undefined) return setMessage('네이버 지도 링크(naver.me 또는 map.naver.com)만 넣을 수 있어요.')

    const row = { name, category: form.category, naver_url, memo: form.memo.trim() || null, tipped_by: form.tipper.trim() || null }
    setBusy(true)
    // .select()로 실제 저장된 줄을 돌려받는다. RLS에 막히면 오류가 나거나 0줄이 오기 때문.
    const { data, error } = editingId
      ? await supabase.from('places').update(row).eq('id', editingId).select()
      : await supabase.from('places').insert({ ...row, region_id: region.id }).select()
    setBusy(false)
    if (error) return setMessage(`저장 실패: ${error.message}`)
    if (!data?.length) return setMessage('저장 실패: 이 계정에는 수정 권한이 없어요.')

    const saved = data[0]
    onChange((list) =>
      editingId ? list.map((p) => (p.id === saved.id ? saved : p)) : [...list, saved],
    )
    if (!editingId) goTo(places.length) // 새로 추가한 장소가 보이게 마지막 쪽으로
    setMessage(`${saved.name} ${editingId ? '수정됨' : '추가됨'}${fromTip && !editingId ? ' (추천함에서 뺐어요)' : ''}`)
    if (fromTip && !editingId) onDraftUsed?.(fromTip)
    setFromTip(null)
    setEditingId(null)
    setForm(EMPTY)
  }

  async function remove(p) {
    // 실수로 지우지 않게, 처음 누르면 "한 번 더" 버튼으로 바뀐다.
    if (confirmId !== p.id) return setConfirmId(p.id)
    setBusy(true)
    const { data, error } = await supabase.from('places').delete().eq('id', p.id).select()
    setBusy(false)
    setConfirmId(null)
    if (error) return setMessage(`삭제 실패: ${error.message}`)
    if (!data?.length) return setMessage('삭제 실패: 이 계정에는 수정 권한이 없어요.')
    onChange((list) => list.filter((x) => x.id !== p.id))
    if (editingId === p.id) cancelEdit()
    setMessage(`${p.name} 삭제됨`)
  }

  return (
    <div className="admin-places">
      <strong className="admin-sub">
        {PLACES_TITLE} {places.length > 0 && <span>{places.length}</span>}
        <CategoryCounts places={places} />
      </strong>

      {places.length > 0 && (
        <ul className="admin-place-list">
          {shown.map((p) => (
            <li key={p.id} className={[p.id === editingId && 'editing', p.memo && 'has-memo'].filter(Boolean).join(' ') || undefined}>
              <PlaceTag category={p.category} />
              <span className="admin-place-name">
                <PlaceName place={p} />
              </span>
              <button type="button" disabled={busy} onClick={() => startEdit(p)}>
                수정
              </button>
              <button
                type="button"
                className={confirmId === p.id ? 'danger' : undefined}
                disabled={busy}
                onClick={() => remove(p)}
                onBlur={() => setConfirmId(null)}
              >
                {confirmId === p.id ? '정말 삭제' : '삭제'}
              </button>
              <PlaceMemo memo={p.memo} />
            </li>
          ))}
        </ul>
      )}
      {pager}

      <form className="admin-place-form" onSubmit={submit}>
        {/* 순서: 네이버 지도 링크 → 장소 이름 → 분류 → 한 줄 평 (2026-12-19 JONN 요청, 짬뽕 입력 칸과 같은 순서) */}
        <input
          value={form.link}
          onChange={set('link')}
          placeholder="네이버 지도 링크 (공유 → 복사한 글 그대로 OK)"
          aria-label="네이버 지도 링크"
        />
        <input
          value={form.name}
          onChange={set('name')}
          placeholder="장소 이름"
          aria-label="장소 이름"
          maxLength={60}
        />
        <div className="admin-cats" role="radiogroup" aria-label="분류">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={form.category === c}
              style={{ '--tag': CATEGORY_COLORS[c] }}
              onClick={() => setForm((f) => ({ ...f, category: c }))}
            >
              {categoryLabel(c)}
            </button>
          ))}
        </div>
        <input
          value={form.memo}
          onChange={set('memo')}
          placeholder="한 줄 평 (40자까지, 없어도 돼요)"
          aria-label="한 줄 평"
          maxLength={40}
        />
        <input
          value={form.tipper}
          onChange={set('tipper')}
          placeholder="제보한 사람 (추천으로 온 곳만, 없으면 비워 두기)"
          aria-label="제보한 사람"
          maxLength={30}
        />
        <div className="admin-form-buttons">
          <button className="primary" disabled={busy}>
            {editingId ? '수정 저장' : '+ 장소 추가'}
          </button>
          {(editingId || fromTip) && (
            <button type="button" onClick={cancelEdit} disabled={busy}>
              취소
            </button>
          )}
        </div>
      </form>

      {message && (
        <p className="admin-message" role="status">
          {message}
        </p>
      )}
    </div>
  )
}
