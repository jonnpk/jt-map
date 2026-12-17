import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { ShareShell } from './ShareButton.jsx'
import { MENUS, MENU_COLORS } from './jjamppong.js'
import { CATEGORIES, CATEGORY_COLORS, categoryLabel } from './places.js'
import { MiniBowl } from './JjBits.jsx'
import { SEOUL_ID } from './seoulGu.js'
import {
  TIP_MEMO_MAX,
  TIP_MIN_FILL_MS,
  TIP_NAME_MAX,
  TIP_SENDER_MAX,
  TIP_TEXT,
  cooldownLeft,
  markSent,
  nameFromNaverShare,
  shortRegionName,
  tipUrl,
} from './jjTips.js'

// 방문자 제보 창 (공개 화면). kind 'jj' = 짬뽕 맛집 제보(2026-12-16), 'travel' = 여행 "여기 가보세요!" 장소 추천(2026-12-17).
// 규칙·문구는 src/jjTips.js, DB는 supabase/jj-tips.sql + supabase/tips-travel.sql
// 버튼 자리 (JONN 결정 "둘 다"):
//  - 첫 화면: PC·태블릿은 정보 카드 맨 아래 줄, 휴대폰은 맨 아래 "안 먹어봄" 줄 오른쪽 (src/Hud.jsx)
//  - 지역 카드(시트) 맨 아래: "강릉에 다른 짬뽕 맛집 아세요?" — 여기서 열면 그 지역이 제보에 붙는다 (src/RegionSheet.jsx)
// 창은 공유 창과 같은 틀(ShareShell): PC는 가운데 창, 휴대폰은 아래에서 올라오는 시트.

// 도트 연필 아이콘 (제보 = 쪽지 쓰기)
const PEN = ['.....##', '....###', '...###.', '..###..', '.###...', '##.....', '#......']
export function TipIcon() {
  const dots = PEN.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? [x, y] : null)).filter(Boolean))
  return (
    <svg className="tip-icon" viewBox="0 0 7 7" aria-hidden="true">
      {dots.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.45} />
      ))}
    </svg>
  )
}

// 제보 창을 여는 버튼. place: 'card'(PC 정보 카드 줄) | 'row'(휴대폰 아래 줄) | 'sheet'(지역 카드 안)
export function TipButton({ onClick, place = 'card', children }) {
  return (
    <button type="button" className={`tip-open tip-open-${place}`} onClick={onClick} aria-haspopup="dialog">
      <TipIcon />
      {children}
    </button>
  )
}

// 지역 카드(시트) 맨 아래 줄: 기록이 있는 지역이면 "다른 곳", 아니면 "알려주세요"
export function TipSheetLine({ region, seen, kind = 'jj', onTip }) {
  const short = shortRegionName(region)
  const t = TIP_TEXT[kind]
  return (
    <div className="tip-sheet-line">
      <span>{seen ? t.sheetSeen(short) : t.sheetNew(short)}</span>
      <TipButton place="sheet" onClick={() => onTip(region)}>
        {kind === 'jj' ? '제보하기' : '추천하기'}
      </TipButton>
    </div>
  )
}

const EMPTY = { link: '', name: '', menu: null, category: null, memo: '', sender: '', trap: '' }

// region: 지역 카드에서 열었으면 그 지역 (없으면 null).
// existing: 지도에 이미 있는 곳들 (짬뽕집 또는 JONN's Pick 장소). 같은 링크면 막고,
//   링크 없이 보내면(2026-12-17 JONN: 링크는 선택) 같은 지역에 같은 이름이 있을 때 막는다.
export default function TipDialog({ kind = 'jj', region, existing = [], onClose }) {
  const t = TIP_TEXT[kind]
  const jj = kind === 'jj'
  const [form, setForm] = useState(EMPTY)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentName, setSentName] = useState('') // 보내기 성공 → 고마워요 화면
  const openedAt = useRef(Date.now())
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  // 휴대폰에서 창이 떠 있는 동안 뒤 지도가 같이 움직이지 않게
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  function changeLink(value) {
    set('link', value)
    setMessage('')
  }

  // 링크 칸에 네이버 지도 "공유 → 복사" 글을 통째로 붙여넣으면: 칸에는 주소만 넣고, 가게 이름 칸이 비어 있으면 이름도 채운다.
  // (한 줄 입력칸은 붙여넣은 글의 줄바꿈을 지워 버려서, 줄이 살아 있는 붙여넣기 순간에 읽는다)
  function pasteLink(e) {
    const text = e.clipboardData?.getData('text') ?? ''
    if (!/\n/.test(text)) return // 주소 한 줄이면 평소처럼
    const url = tipUrl(text)
    if (!url) return
    e.preventDefault()
    const name = nameFromNaverShare(text)
    setForm((f) => ({ ...f, link: url, name: f.name.trim() ? f.name : name }))
    setMessage('')
  }

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const naver_url = tipUrl(form.link)
    const name = form.name.trim()
    if (naver_url === undefined) return setMessage('네이버 지도 링크(naver.me 또는 map.naver.com)만 넣을 수 있어요. 없으면 비워 두세요.')
    if (!name) return setMessage(`${t.nameLabel}을 적어주세요.`)
    const already = naver_url
      ? existing.find((s) => s.naver_url && s.naver_url === naver_url)
      : region && existing.find((s) => inArea(s.region_id, region.id) && sameName(s.name, name))
    if (already) return setMessage(`${already.name}은(는) 이미 지도에 있어요!`)
    const wait = cooldownLeft()
    if (wait) return setMessage(`방금 제보를 보냈어요. ${Math.ceil(wait / 1000)}초 뒤에 다시 보내주세요.`)

    // 로봇 거르기: 사람 눈에 안 보이는 함정 칸을 채웠거나, 창을 열자마자(3초 안) 보냈으면
    // 보낸 척 고마워요 화면만 보여주고 실제로는 아무것도 저장하지 않는다.
    if (form.trap || Date.now() - openedAt.current < TIP_MIN_FILL_MS) return setSentName(name)

    setBusy(true)
    setMessage('')
    // 방문자는 표를 읽을 수 없어서 .select() 없이 넣기만 한다 (supabase/jj-tips.sql 의 RLS)
    const { error } = await supabase.from('jj_tips').insert({
      kind,
      naver_url,
      name,
      region_id: region?.id ?? null,
      menu: jj ? form.menu : null,
      category: jj ? null : form.category,
      memo: form.memo.trim() || null,
      sender: form.sender.trim() || null,
    })
    setBusy(false)
    if (error) {
      if (error.code === '23505')
        return setMessage(jj ? '이미 누가 제보한 가게예요. 고마워요! JONN이 곧 먹어볼게요.' : '이미 누가 추천한 곳이에요. 고마워요! JONN이 꼭 가볼게요.')
      if (/too_many_tips/.test(error.message)) return setMessage('지금 제보가 많이 몰렸어요. 잠시 뒤에 다시 보내주세요.')
      if (/tips_full/.test(error.message)) return setMessage('제보함이 꽉 찼어요. JONN이 정리하면 다시 받을게요.')
      console.warn('제보를 보내지 못했어요:', error.message)
      return setMessage('보내지 못했어요. 잠시 뒤에 다시 해주세요.')
    }
    markSent()
    setSentName(name)
  }

  if (sentName) {
    return (
      <ShareShell title={t.title} icon={<TipIcon />} className="tip-dialog" onClose={onClose}>
        <div className="tip-thanks" role="status">
          <span className="tip-thanks-bowl" aria-hidden="true">
            {jj ? <MiniBowl color="var(--high)" /> : <TipIcon />}
          </span>
          <p className="tip-thanks-big">{jj ? '후루룩! 고마워요' : '부릉! 고마워요'}</p>
          <p className="tip-thanks-text">
            {sentName} {jj ? '제보' : '추천'}가 JONN에게 도착했어요.
            <br />
            {t.thanks}
          </p>
          <button type="button" className="tip-back" onClick={onClose}>
            지도로 돌아가기
          </button>
        </div>
      </ShareShell>
    )
  }

  return (
    <ShareShell title={t.title} icon={<TipIcon />} className="tip-dialog" onClose={onClose}>
      <p className="share-hint">{t.hint}</p>
      <form className="tip-form" onSubmit={submit} noValidate>
        {region && <p className="tip-region">📍 {region.label}{jj ? '에서 제보' : ' 추천'}</p>}

        <label className="tip-field">
          <span className="tip-label">
            <span>
              네이버 지도 링크
            </span>
            <small>선택</small>
          </span>
          <input
            value={form.link}
            onChange={(e) => changeLink(e.target.value)}
            onPaste={pasteLink}
            placeholder="https://naver.me/..."
            inputMode="url"
            autoComplete="off"
          />
          <span className="tip-help">네이버 지도 → 가게 → 공유 → 복사 → 여기 붙여넣기</span>
        </label>

        <label className="tip-field">
          <span className="tip-label">
            <span>
              {t.nameLabel} <b aria-hidden="true">*</b>
            </span>
          </span>
          <input
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            maxLength={TIP_NAME_MAX}
            autoComplete="off"
            required
          />
        </label>

        {/* 짬뽕: 대표 메뉴 / 여행: 분류 (둘 다 고르지 않아도 된다) */}
        <div className="tip-field">
          <span className="tip-label">
            <span>{jj ? '대표 메뉴' : '분류'}</span>
            <small>선택</small>
          </span>
          <div className="tip-menus" role="radiogroup" aria-label={jj ? '대표 메뉴' : '분류'}>
            {jj
              ? MENUS.map((m) => (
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
                ))
              : CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={form.category === c}
                    style={{ '--tag': CATEGORY_COLORS[c] }}
                    onClick={() => set('category', form.category === c ? null : c)}
                  >
                    {categoryLabel(c)}
                  </button>
                ))}
          </div>
        </div>

        <label className="tip-field">
          <span className="tip-label">
            <span>추천 한마디</span>
            <small>
              선택 · {form.memo.length}/{TIP_MEMO_MAX}
            </small>
          </span>
          <input
            value={form.memo}
            onChange={(e) => set('memo', e.target.value)}
            maxLength={TIP_MEMO_MAX}
            placeholder={t.memoHolder}
            autoComplete="off"
          />
        </label>

        <label className="tip-field">
          <span className="tip-label">
            <span>보내는 사람</span>
            <small>선택 · 인스타 아이디나 별명</small>
          </span>
          <input
            value={form.sender}
            onChange={(e) => set('sender', e.target.value)}
            maxLength={TIP_SENDER_MAX}
            placeholder="예: @noodle_lover"
            autoComplete="off"
          />
          <span className="tip-help">지도에 오르면 이 이름이 🙌 표시와 함께 보여요</span>
        </label>

        {/* 로봇 함정 칸: 사람 눈과 화면 읽기 프로그램에는 안 보인다. 로봇은 칸이 보이면 다 채우는 버릇이 있다 */}
        <input
          className="tip-trap"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={form.trap}
          onChange={(e) => set('trap', e.target.value)}
        />

        {message && (
          <p className="tip-message" role="alert">
            {message}
          </p>
        )}
        <button className="tip-send" disabled={busy}>
          {jj ? <MiniBowl color="currentColor" /> : <TipIcon />}
          {busy ? '보내는 중…' : jj ? '제보 보내기' : '추천 보내기'}
        </button>
        <p className="tip-foot">{t.foot}</p>
      </form>
    </ShareShell>
  )
}

// 링크 없이 온 제보가 이미 지도에 있는 곳인지 볼 때 쓰는 도우미
// 이름은 띄어쓰기·대소문자를 빼고 비교한다 ("홍콩 반점" = "홍콩반점")
const sameName = (a, b) => a.replace(/\s+/g, '').toLowerCase() === b.replace(/\s+/g, '').toLowerCase()
// 서울 전체에서 보낸 제보는 서울 모든 구 가게와 비교한다 (서울 짬뽕집은 구 번호로 저장됨)
const inArea = (id, regionId) => id === regionId || (regionId === SEOUL_ID && id?.startsWith('11'))
