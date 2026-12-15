import { useEffect, useRef, useState } from 'react'
import { PLACES_TITLE } from './texts.js'

// 랜덤 Pick 버튼: 검색칸 오른쪽의 네모 주사위.
// 누르면 주사위가 데굴데굴 굴러가고(눈이 몇 번 바뀌고), JONN's Pick 중 한 곳으로 지도가 날아간다.
// 버튼 테두리가 주사위 모서리, 안쪽 동그란 점이 주사위 눈이다 (지도와 같은 도트).

// 주사위 눈 위치 (3×3 칸 중 어디에 점이 있는지)
const FACES = [
  [[1, 1]],
  [[0, 0], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
]
const ROLL_STEPS = 6 // 굴러가는 동안 눈이 바뀌는 횟수
const ROLL_MS = 70 // 눈 하나가 보이는 시간

const LABEL = `${PLACES_TITLE} 중 한 곳 랜덤으로 보기`

export default function RandomPick({ onPick }) {
  const [face, setFace] = useState(4) // 처음엔 5 눈
  const [rolling, setRolling] = useState(false)
  const timer = useRef(0)

  useEffect(() => () => clearTimeout(timer.current), [])

  function roll() {
    if (rolling) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still) {
      setFace(Math.floor(Math.random() * 6))
      onPick()
      return
    }
    // 눈을 몇 번 바꾸다가 멈추면 지도가 날아간다
    setRolling(true)
    let step = 0
    let last = face
    const next = () => {
      let f = Math.floor(Math.random() * 5)
      if (f >= last) f += 1 // 같은 눈이 두 번 연속 나오지 않게
      last = f
      setFace(f)
      step += 1
      if (step < ROLL_STEPS) timer.current = setTimeout(next, ROLL_MS)
      else {
        setRolling(false)
        onPick()
      }
    }
    next()
  }

  return (
    <button
      type="button"
      className={rolling ? 'random-pick is-rolling' : 'random-pick'}
      onClick={roll}
      aria-label={LABEL}
      title={LABEL}
    >
      <svg viewBox="0 0 3 3" aria-hidden="true">
        {FACES[face].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.36} />
        ))}
      </svg>
    </button>
  )
}
