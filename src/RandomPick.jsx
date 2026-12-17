import { useEffect, useRef, useState } from 'react'
import { PLACES_TITLE } from './texts.js'

// 랜덤 Pick 버튼: 검색칸 오른쪽의 네모 주사위.
// 누르면 주사위가 데굴데굴 굴러가고(눈이 몇 번 바뀌고), JONN's Pick 중 한 곳으로 지도가 날아간다.
// 버튼 테두리가 주사위 모서리, 안쪽 동그란 점이 주사위 눈이다 (지도와 같은 도트).
// 가만히 있을 때도 4초마다 누를 때와 똑같이 한 번 데굴데굴 굴러간다 (2026-12-17 JONN: 주변에서 주사위인 줄 몰라서).
//   지도는 안 날아가고 굴러가는 모습만. 글자를 치는 중·다른 탭을 보는 중·마우스를 올린 동안은 쉰다.
// PC에서 마우스를 올리면 눈이 빠르게 바뀌고 ("눌러 봐" 신호), 오른쪽에 사이트 모양 말풍선이 뜬다.
// 움직임 줄이기 설정이면 움직임은 모두 안 한다 (말풍선은 뜬다).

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
const IDLE_MS = 4000 // 가만히 있을 때 이만큼마다 한 번 굴러간다
const HOVER_MS = 140 // 마우스를 올리고 있는 동안 눈이 바뀌는 간격

// 말풍선 글자 (여행 / 짬뽕). label은 화면 읽기 프로그램용 한 줄 설명
const TEXT = {
  travel: {
    title: '랜덤 Pick',
    desc: `주사위를 굴려 ${PLACES_TITLE} 한 곳으로`,
    label: `${PLACES_TITLE} 중 한 곳 랜덤으로 보기`,
  },
  jj: {
    title: '오늘의 짬뽕',
    desc: '주사위를 굴려 짬뽕집 한 곳으로',
    label: '오늘의 짬뽕: 짬뽕집 한 곳 랜덤으로 보기',
  },
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
// 검색칸 등에 글자를 치는 중이면 옆에서 주사위가 번쩍이지 않게 쉰다
const typing = () => {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}
// 지금 눈(last)과 다른 눈 하나를 고른다
const otherFace = (last) => {
  const f = Math.floor(Math.random() * 5)
  return f >= last ? f + 1 : f
}

export default function RandomPick({ onPick, mode = 'travel' }) {
  const text = TEXT[mode] || TEXT.travel
  const [face, setFace] = useState(4) // 처음엔 5 눈
  const [roll, setRoll] = useState(null) // 굴러가는 중: 'pick'(눌러서) | 'idle'(4초마다 저절로) | null
  const [hover, setHover] = useState(false) // 마우스를 올려 둔 상태 (PC)
  const [tip, setTip] = useState(false) // 말풍선 보이기
  const timer = useRef(0)
  const faceRef = useRef(face)
  faceRef.current = face

  useEffect(() => () => clearTimeout(timer.current), [])

  // 눈을 ROLL_STEPS번 바꾸며 흔들리다가 멈춘다. 다 굴러가면 done을 부른다
  function play(kind, done) {
    clearTimeout(timer.current)
    setRoll(kind)
    let step = 0
    let last = faceRef.current
    const next = () => {
      const f = otherFace(last) // 같은 눈이 두 번 연속 나오지 않게
      last = f
      setFace(f)
      step += 1
      if (step < ROLL_STEPS) timer.current = setTimeout(next, ROLL_MS)
      else {
        setRoll(null)
        done?.()
      }
    }
    next()
  }

  // 평소엔 IDLE_MS마다 한 번 굴러가고, 마우스를 올리면 HOVER_MS마다 눈만 바꾼다 (굴러가는 중엔 굴리기가 맡는다)
  useEffect(() => {
    if (roll || reducedMotion()) return
    const id = hover
      ? setInterval(() => setFace(otherFace), HOVER_MS)
      : setInterval(() => {
          if (!document.hidden && !typing()) play('idle')
        }, IDLE_MS)
    return () => clearInterval(id)
  }, [hover, roll])

  function onClick() {
    if (roll === 'pick') return
    setTip(false) // 지도가 날아가니 말풍선은 접는다 (마우스를 뗐다 다시 올리면 또 뜬다)
    if (reducedMotion()) {
      setFace(Math.floor(Math.random() * 6))
      onPick()
      return
    }
    play('pick', onPick) // 저절로 굴러가던 중이었어도 처음부터 다시 굴린다
  }

  return (
    <span className="random-pick-wrap">
      <button
        type="button"
        className={roll ? 'random-pick is-rolling' : 'random-pick'}
        onClick={onClick}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'mouse') return
          setHover(true)
          setTip(true)
        }}
        onPointerLeave={() => {
          setHover(false)
          setTip(false)
        }}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && setTip(true)}
        onBlur={() => setTip(false)}
        aria-label={text.label}
      >
        <svg viewBox="0 0 3 3" aria-hidden="true">
          {FACES[face].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.36} />
          ))}
        </svg>
      </button>
      {/* PC 말풍선: 브라우저 기본 회색 글상자 대신 지도 툴팁과 같은 모양 (흰 테두리 + 라임/빨강 그림자 + 도트 꼬리) */}
      <span className={tip ? 'pick-tip is-on' : 'pick-tip'} aria-hidden="true">
        <b>{text.title}</b>
        <span>{text.desc}</span>
      </span>
    </span>
  )
}
