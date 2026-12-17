import { colorOf, glows, hpCells, levelMax, levels, summarize } from './visitStatus.js'
import { Bowls } from './Stars.jsx'
import { bowlName } from './jjamppong.js'
import { ModeSwitch, MiniBowl } from './JjBits.jsx'
import { JJ_SUBTITLE, TRAVEL_SUBTITLE, VISIT_RATE_LABEL } from './texts.js'
import Rider from './Rider.jsx'
import LegendRail from './LegendRail.jsx'
import { TipButton } from './TipDialog.jsx'
import { TIP_TEXT } from './jjTips.js'

const HP_CELLS = 32 // 진행 바 칸 수
const HP_BOWLS = 20 // 짬뽕 모드 진행 바 그릇 수 (그릇은 칸보다 커야 그릇으로 보여서 적게)
const BAR_ROWS = 5 // 범례 막대의 가장 높은 칸 수 (지역이 가장 많은 별점이 이 높이)

// 지역 수 → 막대 칸 수. 0곳이면 0칸, 1곳이라도 있으면 최소 1칸, 가장 많은 별점이 BAR_ROWS칸.
const barRows = (n, max) => (n && max ? Math.max(1, Math.round((n / max) * BAR_ROWS)) : 0)

// 화면 위에 떠 있는 정보: 로고, "43 / 161" 큰 숫자, 여정(가본 비율), 칸 진행 바, 지역 검색, 범례.
// PC에서는 왼쪽 위 카드 + 왼쪽 아래 범례 카드, 휴대폰에서는 위쪽 + 아래쪽 한 줄 (CSS가 바꿔 준다).
// search: 지역 검색칸 (App이 넘겨준다). 카드 맨 아래에 붙는다.
// rider: 슈퍼커브 탄 JONN 애니메이션을 보여줄지 (공개 화면에서만). PC는 범례 카드 오른쪽 옆, 좁은 화면은 범례 카드 위 (자리는 App.css의 .rider).
// focusStars / onFocusStars: 범례의 별점 점을 누르면 그 별점인 지역만 지도에서 빛난다 (다시 누르기·✕ 단추·Esc로 전체).
//   onFocusStars가 없으면(관리자 화면) 누를 수 없는 그냥 범례.
// mode: 'travel'(여행) | 'jj'(짬뽕 모드, 시안). onMode가 있으면 로고 옆에 모드 스위치. bowls: 기록한 짬뽕집 수
// onTip: 공개 화면의 "맛집 제보"(짬뽕) / "장소 추천"(여행) 버튼을 눌렀을 때 (src/TipDialog.jsx). PC는 정보 카드 맨 아래 줄, 휴대폰은 아래 줄 오른쪽.
// share: "공유하기" 버튼 (공개 화면만, App이 넘겨준다). PC는 "여정 N%" 줄 오른쪽, 휴대폰은 숫자 줄 오른쪽 끝.
export default function Hud({ regionIds, starMap, search, share, onTip, rider = false, focusStars = 0, onFocusStars, mode = 'travel', onMode, bowls = 0 }) {
  const jj = mode === 'jj'
  const scoreWord = jj ? '그릇' : '별점'
  const { total, visited, none, percent, byStars } = summarize(starMap, regionIds)
  const cells = hpCells(starMap, regionIds, jj ? HP_BOWLS : HP_CELLS)
  const steps = levels() // 여행 = 별 0.5 ~ 5 (10칸), 짬뽕 = 그릇 1 ~ 3개 (3칸)
  const maxCount = Math.max(0, ...steps.map((s) => byStars[s]))
  // 별점 이름: 여행은 "별 4.5" ('점'을 붙이면 지역을 평가하는 느낌이 나서 2026-12-16 뺌), 짬뽕은 "그릇 2개"
  const levelName = (s) => (jj ? bowlName(s) : `별 ${s}`)
  // 거르는 중일 때 문구: PC 제목 줄 "별 4.5 · 12곳만 보는 중", 휴대폰 단추 "별 4.5 · 12곳"
  const focusWord = focusStars ? `${levelName(focusStars)} · ${byStars[focusStars] ?? 0}곳만 보는 중` : ''
  const focusShort = focusStars ? `${levelName(focusStars)} · ${byStars[focusStars] ?? 0}곳` : ''

  return (
    <>
      <header className="hud-top">
        <div className="hud-brand">
          <span className="hud-brand-row">
            <span className="logo">
              JT<i>·</i>MAP
            </span>
            {onMode && <ModeSwitch mode={mode} onMode={onMode} />}
          </span>
          <span className="hud-sub">{jj ? JJ_SUBTITLE : TRAVEL_SUBTITLE}</span>
        </div>
        {total > 0 && (
          <>
            <p className="hud-stat">
              <strong className="hud-big">{visited}</strong>
              <span className="hud-of"> / {total}</span>
              <span className="hud-pct-inline">
                {' '}
                · {jj ? `짬뽕집 ${bowls}곳` : `${VISIT_RATE_LABEL} ${percent}%`}
              </span>
            </p>
            <div className={share ? 'hud-pct has-share' : 'hud-pct'}>
              <span className="hud-pct-text">
                {jj ? (
                  <>
                    짬뽕집 <b>{bowls}</b>곳 · {percent}%
                  </>
                ) : (
                  <>
                    {VISIT_RATE_LABEL} <b>{percent}%</b>
                  </>
                )}
              </span>
              {share}
            </div>
            {/* 칸 진행 바. 짬뽕 모드에서는 칸이 작은 도트 그릇 모양 (뜻은 같다: 전국 중 먹어 본 지역 비율) */}
            <div className={jj ? 'hp hp-bowls' : 'hp'} aria-hidden="true">
              {cells.map((s, j) =>
                jj ? <MiniBowl key={j} color={colorOf(s)} /> : <i key={j} style={{ background: colorOf(s) }} />,
              )}
            </div>
          </>
        )}
        {search}
        {onTip && (
          <div className="tip-card-line">
            <span>{TIP_TEXT[mode].cardLine}</span>
            <TipButton place="card" onClick={() => onTip(null)}>
              {TIP_TEXT[mode].button}
            </TipButton>
          </div>
        )}
      </header>

      {total > 0 && (
        <aside className={onFocusStars ? 'hud-legend has-rail' : 'hud-legend'} aria-label="범례">
          {rider && <Rider key={jj ? 'soup' : 'bike'} variant={jj ? 'soup' : 'bike'} />}
          {/* 별점 색 10칸 + 그 위에 "그 별점인 지역 수"를 점 막대로 (숫자를 점 아래에 쓰면 점수처럼 읽혀서 막대로 바꿈) */}
          <div className="legend-scale">
            {focusStars ? (
              <button type="button" className="legend-star-word legend-clear" onClick={() => onFocusStars?.(0)}>
                {focusWord} <span aria-hidden="true">✕</span>
              </button>
            ) : (
              <span className="legend-star-word">
                {scoreWord}별 지역 수{onFocusStars && <span className="legend-tip"> · 누르면 그 {scoreWord}만</span>}
              </span>
            )}
            {/* 양 끝 숫자: 여행 "0.5 … 5". 짬뽕은 칸마다 그릇 1 ~ 3개 그림이 있어서 숫자를 안 쓴다 */}
            <span className="legend-end">{jj ? '' : steps[0]}</span>
            <span
              className={`${focusStars ? 'legend-dots has-focus' : 'legend-dots'}${jj ? ' is-bowls' : ''}`}
              style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}
            >
              {steps.map((s) => {
                const on = focusStars === s
                const n = byStars[s]
                const dot = (
                  <>
                    {/* 막대: 지역 수만큼 쌓인 작은 점 (가장 많은 별점이 BAR_ROWS칸, 1곳이라도 있으면 최소 1칸) */}
                    <span className="legend-bar" aria-hidden="true">
                      {Array.from({ length: barRows(n, maxCount) }, (_, k) => (
                        <i key={k} style={{ background: colorOf(s) }} />
                      ))}
                    </span>
                    {/* 짬뽕: 색 점 대신 그 단계의 그릇 그림 (빈 그릇 칸이 같이 보여서 3개가 최고라는 게 보인다) */}
                    {jj ? (
                      <>
                        <Bowls value={s} size={9} color={colorOf(s)} className={glows(s) ? 'legend-bowls is-glow' : 'legend-bowls'} />
                        <span className="legend-name">{bowlName(s)}</span>
                      </>
                    ) : (
                      <i
                        className="dot"
                        style={{
                          background: colorOf(s),
                          boxShadow: glows(s) || on ? 'var(--glow)' : undefined,
                        }}
                      />
                    )}
                  </>
                )
                const title = `${levelName(s)}: ${n}곳`
                if (!onFocusStars)
                  return (
                    <span key={s} className="legend-col" title={title}>
                      {dot}
                    </span>
                  )
                return (
                  <button
                    type="button"
                    key={s}
                    className={on ? 'legend-col is-on' : 'legend-col'}
                    title={on ? `${title} · 다시 누르면 전체` : `${title} · 누르면 이 ${scoreWord}만 보기`}
                    aria-label={`${levelName(s)} 지역만 보기 (${n}곳)`}
                    aria-pressed={on}
                    disabled={!n && !on}
                    onClick={() => onFocusStars(on ? 0 : s)}
                  >
                    {dot}
                  </button>
                )
              })}
            </span>
            <span className="legend-end">{jj ? '' : levelMax()}</span>
          </div>
          <ul>
            {focusStars ? (
              // 휴대폰에서만 보이는 "거르기 풀기" 단추 (PC는 위 제목 줄이 같은 일을 한다)
              <li className="legend-clear-row">
                <button type="button" className="legend-clear-chip" onClick={() => onFocusStars?.(0)}>
                  {focusShort} <span aria-hidden="true">✕</span>
                </button>
              </li>
            ) : null}
            <li className={focusStars ? 'legend-none is-hidden-mobile' : 'legend-none'}>
              <span className="dot" style={{ background: colorOf(0) }} />
              <span>{jj ? '안 먹어봄' : '안 가봄'}</span>
              <span className="legend-count">{none}곳</span>
            </li>
          </ul>
          {/* 휴대폰에서만 보이는 "맛집 제보" (PC·태블릿은 정보 카드 맨 아래 줄) */}
          {onTip && (
            <TipButton place="row" onClick={() => onTip(null)}>
              {TIP_TEXT[mode].button}
            </TipButton>
          )}
        </aside>
      )}
      {/* 휴대폰 공개 화면: 별점 범례는 지도 왼쪽 가운데 세로 줄 (PC에서는 CSS가 숨긴다) */}
      {total > 0 && onFocusStars && (
        <LegendRail byStars={byStars} focusStars={focusStars} onFocusStars={onFocusStars} levelName={levelName} />
      )}
    </>
  )
}
