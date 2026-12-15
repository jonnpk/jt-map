import { BOARD, STAR_VALUES, colorOf, hpCells, summarize } from './visitStatus.js'
import { ModeSwitch, MiniBowl } from './JjBits.jsx'
import { VISIT_RATE_LABEL } from './texts.js'
import Rider from './Rider.jsx'

const HP_CELLS = 32 // 진행 바 칸 수
const HP_BOWLS = 20 // 짬뽕 모드 진행 바 그릇 수 (그릇은 칸보다 커야 그릇으로 보여서 적게)

// 화면 위에 떠 있는 정보: 로고, "43 / 161" 큰 숫자, 여정(가본 비율), 칸 진행 바, 지역 검색, 범례.
// PC에서는 왼쪽 위 카드 + 왼쪽 아래 범례 카드, 휴대폰에서는 위쪽 + 아래쪽 한 줄 (CSS가 바꿔 준다).
// search: 지역 검색칸 (App이 넘겨준다). 카드 맨 아래에 붙는다.
// rider: 슈퍼커브 탄 JONN 애니메이션을 보여줄지 (공개 화면에서만). 범례 카드 위에 올라타 있다.
// focusStars / onFocusStars: 범례의 별점 점을 누르면 그 별점인 지역만 지도에서 빛난다 (다시 누르면 전체).
//   onFocusStars가 없으면(관리자 화면) 누를 수 없는 그냥 범례.
// mode: 'travel'(여행) | 'jj'(짬뽕 모드, 시안). onMode가 있으면 로고 옆에 모드 스위치. bowls: 기록한 짬뽕집 수
// share: "공유하기" 버튼 (공개 화면만, App이 넘겨준다). PC는 "여정 N%" 줄 오른쪽, 휴대폰은 숫자 줄 오른쪽 끝.
export default function Hud({ regionIds, starMap, search, share, rider = false, focusStars = 0, onFocusStars, mode = 'travel', onMode, bowls = 0 }) {
  const jj = mode === 'jj'
  const scoreWord = jj ? '짬뽕 점수' : '별점'
  const { total, visited, none, percent, byStars } = summarize(starMap, regionIds)
  const cells = hpCells(starMap, regionIds, jj ? HP_BOWLS : HP_CELLS)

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
          <span className="hud-sub">{jj ? 'JONN이 먹어본 전국 짬뽕' : 'JONN이 다녀온 대한민국'}</span>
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
      </header>

      {total > 0 && (
        <aside className="hud-legend" aria-label="범례">
          {rider && <Rider key={jj ? 'soup' : 'bike'} variant={jj ? 'soup' : 'bike'} />}
          {/* 별점 색 10칸, 점 아래에 그 별점인 지역 수 */}
          <div className="legend-scale">
            {focusStars ? (
              <button type="button" className="legend-star-word legend-clear" onClick={() => onFocusStars?.(0)}>
                {jj ? '' : '별 '}{focusStars}점만 보는 중 <span aria-hidden="true">✕</span>
              </button>
            ) : (
              <span className="legend-star-word">
                {scoreWord}{onFocusStars && <span className="legend-tip"> · 점을 누르면 그 {jj ? "점수" : "별점"}만</span>}
              </span>
            )}
            <span className="legend-end">0.5</span>
            <span className={focusStars ? 'legend-dots has-focus' : 'legend-dots'}>
              {STAR_VALUES.map((s) => {
                const on = focusStars === s
                const dot = (
                  <>
                    <i
                      className="dot"
                      style={{
                        background: colorOf(s),
                        boxShadow: s >= BOARD.glowFrom || on ? 'var(--glow)' : undefined,
                      }}
                    />
                    <em className={byStars[s] ? undefined : 'is-zero'}>{byStars[s]}</em>
                  </>
                )
                const title = `별 ${s}점: ${byStars[s]}곳`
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
                    title={on ? `${title} · 다시 누르면 전체` : `${title} · 누르면 이 별점만 보기`}
                    aria-label={`별 ${s}점 지역만 보기 (${byStars[s]}곳)`}
                    aria-pressed={on}
                    disabled={!byStars[s] && !on}
                    onClick={() => onFocusStars(on ? 0 : s)}
                  >
                    {dot}
                  </button>
                )
              })}
            </span>
            <span className="legend-end">5</span>
          </div>
          <ul>
            <li>
              <span className="dot" style={{ background: colorOf(0) }} />
              <span>{jj ? '안 먹어봄' : '안 가봄'}</span>
              <span className="legend-count">{none}</span>
            </li>
          </ul>
        </aside>
      )}
    </>
  )
}
