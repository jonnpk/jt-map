import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { cleanNaverUrl } from './places.js'
import { usePages } from './PlaceBits.jsx'
import { SOUPS, SOUP_COLORS } from './jjamppong.js'
import { ChiliIcon, CrownIcon, ShopDetail, SoupTag } from './JjBits.jsx'
import StarPicker from './StarPicker.jsx'
import { STAR_VALUES, starText } from './visitStatus.js'

// 처음 입력칸 상태 (점수 0 = 아직 안 고름)
const EMPTY = { name: '', score: 0, soup: null, spicy: 0, fire: '', noodle: '', best: false, memo: '', link: '' }

// /admin 짬뽕 모드에서 고른 지역의 짬뽕집을 추가·수정·삭제하는 칸 (AdminPanel 안에 들어간다).
// 장소(AdminPlaces.jsx)와 같은 방식: 저장에 성공하면 onChange로 App의 짬뽕집 목록도 바로 고친다.
// 꼭 적을 것: 가게 이름, 종합 점수. 나머지(국물·맵기·불맛·면·인생 짬뽕·한 줄 평·링크)는 비워 둬도 된다.
export default function AdminJjamppong({ region, shops, onChange }) {
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null) // 고치는 중인 짬뽕집 (null이면 새로 추가)
  const [confirmId, setConfirmId] = useState(null) // "한 번 더 누르면 삭제" 상태
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setForm(EMPTY)
    setEditingId(null)
    setConfirmId(null)
    setMessage('')
  }, [region.id])

  const { shown, pager, goTo } = usePages(shops, region.id)
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  function startEdit(s) {
    setEditingId(s.id)
    setConfirmId(null)
    setMessage('')
    setForm({
      name: s.name,
      score: Number(s.score),
      soup: s.soup,
      spicy: s.spicy ?? 0,
      fire: s.fire ? String(Number(s.fire)) : '',
      noodle: s.noodle ? String(Number(s.noodle)) : '',
      best: s.best,
      memo: s.memo ?? '',
      link: s.naver_url ?? '',
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(EMPTY)
    setMessage('')
  }

  async function submit(e) {
    e.preventDefault()
    const name = form.name.trim()
    const naver_url = cleanNaverUrl(form.link)
    if (!name) return setMessage('가게 이름을 적어 주세요.')
    if (!form.score) return setMessage('종합 점수(별)를 골라 주세요.')
    if (naver_url === undefined) return setMessage('네이버 지도 링크(naver.me 또는 map.naver.com)만 넣을 수 있어요.')

    const row = {
      name,
      score: form.score,
      soup: form.soup,
      spicy: form.spicy || null,
      fire: form.fire ? Number(form.fire) : null,
      noodle: form.noodle ? Number(form.noodle) : null,
      best: form.best,
      memo: form.memo.trim() || null,
      naver_url,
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
    setMessage(`${saved.name} ${editingId ? '수정됨' : '추가됨'}`)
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
                <SoupTag soup={s.soup} />
                <span className="admin-place-name">
                  {s.best && <CrownIcon className="jj-crown" />}
                  <span className="place-name">{s.name}</span>
                </span>
                <b className="jj-score">{starText(Number(s.score))}</b>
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
        <input
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="가게 이름"
          aria-label="가게 이름"
          maxLength={60}
        />

        <div className="admin-jj-field">
          <span className="admin-jj-label">종합</span>
          <StarPicker value={form.score} disabled={busy} onPick={(v) => set('score', v)} emptyText="점수?" />
        </div>

        <div className="admin-jj-field">
          <span className="admin-jj-label">국물</span>
          <div className="admin-cats admin-soups" role="radiogroup" aria-label="국물">
            {SOUPS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={form.soup === s}
                style={{ '--tag': SOUP_COLORS[s] }}
                onClick={() => set('soup', form.soup === s ? null : s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="admin-jj-field">
          <span className="admin-jj-label">맵기</span>
          <div className="admin-chilis" role="radiogroup" aria-label="맵기">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={form.spicy === n}
                aria-label={`맵기 ${n}`}
                className={n <= form.spicy ? 'on' : undefined}
                onClick={() => set('spicy', form.spicy === n ? 0 : n)}
              >
                <ChiliIcon />
              </button>
            ))}
          </div>
        </div>

        <div className="admin-jj-field admin-jj-pair">
          <label>
            <span className="admin-jj-label">불맛</span>
            <ScoreSelect value={form.fire} onChange={(v) => set('fire', v)} label="불맛 점수" />
          </label>
          <label>
            <span className="admin-jj-label">면</span>
            <ScoreSelect value={form.noodle} onChange={(v) => set('noodle', v)} label="면 점수" />
          </label>
        </div>

        <label className="admin-jj-best">
          <input type="checkbox" checked={form.best} onChange={(e) => set('best', e.target.checked)} />
          <CrownIcon className="jj-crown" /> 인생 짬뽕
        </label>

        <input
          value={form.memo}
          onChange={(e) => set('memo', e.target.value)}
          placeholder="한 줄 평 (40자까지, 없어도 돼요)"
          aria-label="한 줄 평"
          maxLength={40}
        />
        <input
          value={form.link}
          onChange={(e) => set('link', e.target.value)}
          placeholder="네이버 지도 링크 (공유 → 복사한 글 그대로 OK)"
          aria-label="네이버 지도 링크"
        />
        <div className="admin-form-buttons">
          <button className="primary" disabled={busy}>
            {editingId ? '수정 저장' : '+ 짬뽕집 추가'}
          </button>
          {editingId && (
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

// 0.5 ~ 5 점 고르기 (불맛·면). 비워 두면 "–" (안 적음)
function ScoreSelect({ value, onChange, label }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="">–</option>
      {STAR_VALUES.map((v) => (
        <option key={v} value={String(v)}>
          {starText(v)}
        </option>
      ))}
    </select>
  )
}
