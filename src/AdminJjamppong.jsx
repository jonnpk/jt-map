import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { cleanNaverUrl } from './places.js'
import { usePages } from './PlaceBits.jsx'
import { MENUS, MENU_COLORS, normalizeBowls } from './jjamppong.js'
import { MenuTag, ShopDetail } from './JjBits.jsx'
import { BowlPicker } from './StarPicker.jsx'
import { Bowls } from './Stars.jsx'

// 처음 입력칸 상태 (그릇 0 = 아직 안 고름)
const EMPTY = { name: '', bowls: 0, menu: null, memo: '', link: '', tipper: '' }

// /admin 짬뽕 모드에서 고른 지역의 짬뽕집을 추가·수정·삭제하는 칸 (AdminPanel 안에 들어간다).
// 장소(AdminPlaces.jsx)와 같은 방식: 저장에 성공하면 onChange로 App의 짬뽕집 목록도 바로 고친다.
// 꼭 적을 것: 가게 이름, 그릇 수(1 ~ 3개, 2026-12-16 별 0.5 ~ 5에서 바꿈). 나머지(대표 메뉴·한 줄 평·링크)는 비워 둬도 된다.
// (2026-12-16 맵기·불맛·면·인생 짬뽕 칸은 뺐다. 옛 기록은 DB 표 jjamppong_backup_20261216 에 있다)
// draft: 제보함에서 [지도에 올리기]를 누른 제보 (src/AdminTips.jsx). 있으면 입력 칸을 그 내용으로 채우고,
//        추가에 성공하면 onDraftUsed(제보)로 알려서 제보함에서 그 쪽지를 지운다.
export default function AdminJjamppong({ region, shops, onChange, draft = null, onDraftUsed }) {
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null) // 고치는 중인 짬뽕집 (null이면 새로 추가)
  const [confirmId, setConfirmId] = useState(null) // "한 번 더 누르면 삭제" 상태
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const [fromTip, setFromTip] = useState(null) // 지금 입력 칸이 채워진 제보 (null = 직접 입력)

  useEffect(() => {
    setForm(EMPTY)
    setEditingId(null)
    setConfirmId(null)
    setMessage('')
    setFromTip(null)
  }, [region.id])

  // 제보함에서 가져온 내용으로 채우기 (위 지역 초기화 다음에 돌아야 해서 이 순서)
  useEffect(() => {
    if (!draft) return
    setForm({ ...EMPTY, name: draft.name, link: draft.naver_url ?? '', menu: MENUS.includes(draft.menu) ? draft.menu : null, tipper: draft.sender ?? '' })
    setEditingId(null)
    setFromTip(draft)
    setMessage(`제보 '${draft.name}' 내용을 채웠어요. 그릇 수를 고르고 추가하세요.`)
  }, [draft])

  const { shown, pager, goTo } = usePages(shops, region.id)
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  function startEdit(s) {
    setFromTip(null)
    setEditingId(s.id)
    setConfirmId(null)
    setMessage('')
    setForm({
      name: s.name,
      bowls: normalizeBowls(s.bowls),
      menu: s.menu,
      memo: s.memo ?? '',
      link: s.naver_url ?? '',
      tipper: s.tipped_by ?? '',
    })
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
    if (!name) return setMessage('가게 이름을 적어주세요.')
    if (!form.bowls) return setMessage('그릇 수(1 ~ 3개)를 골라주세요.')
    if (naver_url === undefined) return setMessage('네이버 지도 링크(naver.me 또는 map.naver.com)만 넣을 수 있어요.')

    const row = {
      name,
      bowls: form.bowls,
      menu: form.menu,
      memo: form.memo.trim() || null,
      naver_url,
      tipped_by: form.tipper.trim() || null, // 제보한 사람 (지도에 "🙌 ○○ 제보"로 보인다)
    }
    setBusy(true)
    // .select()로 실제 저장된 줄을 돌려받는다. RLS에 막히면 오류가 나거나 0줄이 오기 때문.
    const { data, error } = editingId
      ? await supabase.from('jjamppong').update(row).eq('id', editingId).select()
      : await supabase.from('jjamppong').insert({ ...row, region_id: region.id }).select()
    setBusy(false)
    if (error) return setMessage(`저장 실패: ${error.message}`)
    if (!data?.length) return setMessage('저장 실패: 이 계정에는 수정 권한이 없어요.')

    const saved = data[0]
    onChange((list) => (editingId ? list.map((s) => (s.id === saved.id ? saved : s)) : [...list, saved]))
    if (!editingId) goTo(shops.length)
    setMessage(`${saved.name} ${editingId ? '수정됨' : '추가됨'}${fromTip && !editingId ? ' (제보함에서 뺐어요)' : ''}`)
    if (fromTip && !editingId) onDraftUsed?.(fromTip)
    setFromTip(null)
    setEditingId(null)
    setForm(EMPTY)
  }

  async function remove(s) {
    // 실수로 지우지 않게, 처음 누르면 "정말 삭제" 버튼으로 바뀐다.
    if (confirmId !== s.id) return setConfirmId(s.id)
    setBusy(true)
    const { data, error } = await supabase.from('jjamppong').delete().eq('id', s.id).select()
    setBusy(false)
    setConfirmId(null)
    if (error) return setMessage(`삭제 실패: ${error.message}`)
    if (!data?.length) return setMessage('삭제 실패: 이 계정에는 수정 권한이 없어요.')
    onChange((list) => list.filter((x) => x.id !== s.id))
    if (editingId === s.id) cancelEdit()
    setMessage(`${s.name} 삭제됨`)
  }

  return (
    <div className="admin-places admin-jj">
      <strong className="admin-sub">
        짬뽕집 {shops.length > 0 && <span>{shops.length}</span>}
      </strong>

      {shops.length > 0 && (
        <ul className="admin-place-list">
          {shown.map((s) => (
            <li key={s.id} className={s.id === editingId ? 'editing' : undefined}>
              <div className="admin-jj-row">
                <MenuTag menu={s.menu} />
                <span className="admin-place-name">
                  <span className="place-name">{s.name}</span>
                </span>
                <Bowls value={normalizeBowls(s.bowls)} size={10} className="jj-score" />
                <button type="button" disabled={busy} onClick={() => startEdit(s)}>
                  수정
                </button>
                <button
                  type="button"
                  className={confirmId === s.id ? 'danger' : undefined}
                  disabled={busy}
                  onClick={() => remove(s)}
                  onBlur={() => setConfirmId(null)}
                >
                  {confirmId === s.id ? '정말 삭제' : '삭제'}
                </button>
              </div>
              <ShopDetail shop={s} />
            </li>
          ))}
        </ul>
      )}
      {pager}

      <form className="admin-place-form" onSubmit={submit}>
        {/* 순서: 네이버 지도 링크 → 가게 이름 → 한 줄 평 (2026-12-16 JONN 요청) */}
        <input
          value={form.link}
          onChange={(e) => set('link', e.target.value)}
          placeholder="네이버 지도 링크 (공유 → 복사한 글 그대로 OK)"
          aria-label="네이버 지도 링크"
        />
        <input
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="가게 이름"
          aria-label="가게 이름"
          maxLength={60}
        />

        <div className="admin-jj-field">
          <span className="admin-jj-label">그릇</span>
          <BowlPicker value={form.bowls} disabled={busy} onPick={(v) => set('bowls', v)} />
        </div>

        <div className="admin-jj-field">
          <span className="admin-jj-label">대표</span>
          <div className="admin-cats admin-soups" role="radiogroup" aria-label="대표 메뉴">
            {MENUS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={form.menu === m}
                style={{ '--tag': MENU_COLORS[m] }}
                onClick={() => set('menu', form.menu === m ? null : m)}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <input
          value={form.memo}
          onChange={(e) => set('memo', e.target.value)}
          placeholder="한 줄 평 (40자까지, 없어도 돼요)"
          aria-label="한 줄 평"
          maxLength={40}
        />
        <input
          value={form.tipper}
          onChange={(e) => set('tipper', e.target.value)}
          placeholder="제보한 사람 (제보로 온 집만, 없으면 비워 두기)"
          aria-label="제보한 사람"
          maxLength={30}
        />
        <div className="admin-form-buttons">
          <button className="primary" disabled={busy}>
            {editingId ? '수정 저장' : '+ 짬뽕집 추가'}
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
