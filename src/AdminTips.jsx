import { useState } from 'react'
import { MenuTag } from './JjBits.jsx'
import { PlaceTag } from './PlaceBits.jsx'

// /admin 의 "제보함": 방문자가 보낸 쪽지들 (Supabase jj_tips 표).
//  짬뽕 모드 = 짬뽕 맛집 제보 (2026-12-16), 여행 모드 = "여기 가보세요!" 장소 추천 (2026-12-17, 올리면 JONN's Pick)
// 지역을 고르지 않았을 때 관리자 판 맨 위에 보인다. 새 제보가 있으면 빨간 "새 N" 배지.
// 쪽지마다:
//  - 네이버 지도 ↗: 그 가게 링크 열기
//  - 먹어봤어요 → 지도에 올리기: 그 지역을 고르고 짬뽕집 입력 칸을 제보 내용(링크·이름·메뉴)으로 채운다.
//    그릇 수만 골라 추가하면 그 쪽지는 제보함에서 지워진다 (AdminPanel.jsx·AdminJjamppong.jsx)
//  - 먹어볼 곳 / 새 제보로: 아직 못 가봤지만 남겨 둘 쪽지 (배지 수에서 빠진다)
//  - 지우기: 두 번 눌러야 지워진다
// tips: null = 아직 불러오는 중, 'error' = 못 불러옴 (표를 아직 안 만들었을 때)
export default function AdminTips({ kind = 'jj', tips, regions, busy, onUse, onToggleLater, onRemove }) {
  const jj = kind === 'jj'
  const newCount = Array.isArray(tips) ? tips.filter((t) => t.status === 'new').length : 0
  const [open, setOpen] = useState(null) // null = 저절로 (새 제보가 있으면 펼침)
  const [confirmId, setConfirmId] = useState(null)
  const shown = open ?? newCount > 0

  if (tips === null) return null
  if (tips === 'error') {
    return <p className="admin-hint admin-tips-error">제보함을 불러오지 못했어요 (supabase/jj-tips.sql · tips-travel.sql 을 실행했는지 확인)</p>
  }

  const regionName = (id) => regions?.find((r) => r.id === id)?.label ?? null

  return (
    <section className="admin-tips" aria-label={jj ? '짬뽕 맛집 제보함' : '여행 장소 추천함'}>
      <button type="button" className="admin-tips-head" aria-expanded={shown} onClick={() => setOpen(!shown)}>
        <span>
          {jj ? '제보함' : '추천함'}
          {newCount > 0 && <b className="admin-tips-badge">새 {newCount}</b>}
        </span>
        <small>
          받은 {jj ? '제보' : '추천'} {tips.length} {shown ? '▴' : '▾'}
        </small>
      </button>
      {shown &&
        (tips.length === 0 ? (
          <p className="admin-hint">아직 들어온 {jj ? '제보' : '추천'}가 없어요</p>
        ) : (
          <ul className="admin-tips-list">
            {tips.map((t) => (
              <li key={t.id} className={t.status === 'new' ? 'is-new' : 'is-later'}>
                <div className="admin-tip-top">
                  <strong>
                    {t.status === 'new' && <i className="admin-tip-dot" aria-label="새 제보" />}
                    {t.name}
                  </strong>
                  <small>{t.status === 'later' ? (jj ? '먹어볼 곳' : '가볼 곳') : ago(t.created_at)}</small>
                </div>
                <div className="admin-tip-meta">
                  {jj && t.menu && <MenuTag menu={t.menu} />}
                  {!jj && t.category && <PlaceTag category={t.category} />}
                  <span>📍 {regionName(t.region_id) ?? '지역 모름'}</span>
                  <span>· 보낸 사람 {t.sender || '익명'}</span>
                </div>
                {t.memo && <p className="admin-tip-memo">“{t.memo}”</p>}
                <div className="admin-tip-actions">
                  {/* 링크 없이 온 제보(링크는 선택)는 네이버 지도에서 이름으로 찾아 준다 */}
                  <a
                    href={t.naver_url || `https://map.naver.com/p/search/${encodeURIComponent(t.name)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t.naver_url ? '네이버 지도 ↗' : '네이버에서 찾기 ↗'}
                  </a>
                  <button type="button" className="go" disabled={busy} onClick={() => onUse(t)}>
                    {jj ? '먹어봤어요 → 지도에 올리기' : "가봤어요 → JONN's Pick에 올리기"}
                  </button>
                  <button type="button" disabled={busy} onClick={() => onToggleLater(t)}>
                    {t.status === 'new' ? (jj ? '먹어볼 곳' : '가볼 곳') : jj ? '새 제보로' : '새 추천으로'}
                  </button>
                  <button
                    type="button"
                    className={confirmId === t.id ? 'danger' : undefined}
                    disabled={busy}
                    onClick={() => (confirmId === t.id ? (setConfirmId(null), onRemove(t)) : setConfirmId(t.id))}
                    onBlur={() => setConfirmId(null)}
                  >
                    {confirmId === t.id ? '정말 지우기' : '지우기'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ))}
    </section>
  )
}

// "방금" · "5분 전" · "3시간 전" · "2일 전" · "12/1"
function ago(iso) {
  const ms = Date.now() - new Date(iso).getTime()
  const min = Math.floor(ms / 60000)
  if (min < 1) return '방금'
  if (min < 60) return `${min}분 전`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}시간 전`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}일 전`
  const day = new Date(iso)
  return `${day.getMonth() + 1}/${day.getDate()}`
}
