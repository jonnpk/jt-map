import { useState } from 'react'
import { BowlPixel, PixelStar } from './Stars.jsx'
import { BOWL_VALUES, bowlName } from './jjamppong.js'
import { STAR_MAX, starText } from './visitStatus.js'

// 관리자용 별점 고르기. 별 하나를 왼쪽 반 / 오른쪽 반으로 나눠서
// 왼쪽 반을 누르면 0.5점, 오른쪽 반을 누르면 1점 (예: 넷째 별 왼쪽 = 3.5점).
// PC에서는 마우스를 올리면 몇 점이 될지 미리 보여준다.
// emptyText: 아직 안 골랐을 때 오른쪽 글자 (기본 '안 가봄', 짬뽕 점수는 '점수?')
export default function StarPicker({ value, disabled, onPick, emptyText = '안 가봄' }) {
  const [preview, setPreview] = useState(null)
  const shown = preview ?? value

  return (
    <div className="star-picker">
      <div className="star-picker-row" onPointerLeave={() => setPreview(null)}>
        {Array.from({ length: STAR_MAX }, (_, i) => {
          const fill = Math.max(0, Math.min(1, shown - i))
          return (
            <span key={i} className="star star-big">
              <PixelStar />
              {fill > 0 && (
                <span className="star-fill" style={{ width: `${fill * 100}%` }}>
                  <PixelStar />
                </span>
              )}
              {[i + 0.5, i + 1].map((v, half) => (
                <button
                  key={v}
                  type="button"
                  className={`star-hit star-hit-${half ? 'right' : 'left'}`}
                  aria-label={`${starText(v)}점`}
                  aria-pressed={v === value}
                  disabled={disabled}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setPreview(v)}
                  onFocus={() => setPreview(v)}
                  onBlur={() => setPreview(null)}
                  onClick={() => v !== value && onPick(v)}
                />
              ))}
            </span>
          )
        })}
      </div>
      <span className={`star-picker-value${preview != null && preview !== value ? ' is-preview' : ''}`}>
        {shown ? `${starText(shown)}점` : emptyText}
      </span>
    </div>
  )
}

// 관리자용 짬뽕 그릇 고르기: 그릇 3개 중 몇 번째를 누르느냐 (1 ~ 3개). 별 고르기와 같은 자리·모양.
export function BowlPicker({ value, disabled, onPick, emptyText = '그릇?' }) {
  const [preview, setPreview] = useState(null)
  const shown = preview ?? value
  return (
    <div className="star-picker bowl-picker">
      <div className="star-picker-row" onPointerLeave={() => setPreview(null)}>
        {BOWL_VALUES.map((v) => (
          <button
            key={v}
            type="button"
            className={v <= shown ? 'bowl-hit is-on' : 'bowl-hit'}
            aria-label={`그릇 ${v}개 ${bowlName(v)}`}
            aria-pressed={v === value}
            disabled={disabled}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setPreview(v)}
            onFocus={() => setPreview(v)}
            onBlur={() => setPreview(null)}
            onClick={() => v !== value && onPick(v)}
          >
            <BowlPixel />
          </button>
        ))}
      </div>
      <span className={`star-picker-value${preview != null && preview !== value ? ' is-preview' : ''}`}>
        {shown ? `${bowlName(shown)} (${shown}/${BOWL_VALUES.length})` : emptyText}
      </span>
    </div>
  )
}
