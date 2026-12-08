import { useEffect, useState } from 'react'
import { SHARE_FORMATS, shareImageFile } from './shareImage.js'

const FORMATS = ['feed', 'story']

// 관리자 판 안의 "인스타 공유 이미지" 칸.
// 지금 지도를 사진으로 미리 만들어 작은 그림으로 보여주고, 누르면
//  - 휴대폰: 공유 창이 열린다 (인스타그램으로 바로 보내거나 "이미지 저장")
//  - PC: PNG 파일로 내려받는다
// 미리 만들어 두는 이유: 휴대폰 공유 창은 "누른 바로 그 순간"에만 열 수 있어서,
// 누른 뒤에 그림을 만들기 시작하면 너무 늦다고 거절당하기 때문.
export default function SharePanel({ statusMap }) {
  const [files, setFiles] = useState({}) // { feed: File, story: File }
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    setFiles({})
    Promise.all(FORMATS.map((f) => shareImageFile(f, statusMap)))
      .then((list) => !cancelled && setFiles(Object.fromEntries(FORMATS.map((f, i) => [f, list[i]]))))
      .catch((e) => !cancelled && setMessage(`이미지를 만들지 못했어요: ${e.message}`))
    return () => {
      cancelled = true
    }
  }, [statusMap])

  // 작은 미리보기 그림 주소 (화면에서 사라지면 정리)
  const [thumbs, setThumbs] = useState({})
  useEffect(() => {
    const urls = Object.fromEntries(Object.entries(files).map(([f, file]) => [f, URL.createObjectURL(file)]))
    setThumbs(urls)
    return () => Object.values(urls).forEach(URL.revokeObjectURL)
  }, [files])

  async function send(format) {
    const file = files[format]
    if (!file) return
    setMessage('')
    const touch = window.matchMedia('(hover: none)').matches
    if (touch && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (e) {
        if (e.name === 'AbortError') return // 공유 창을 그냥 닫음
        // 공유가 막히면 아래처럼 파일로 받는다
      }
    }
    const a = document.createElement('a')
    a.href = thumbs[format]
    a.download = file.name
    a.click()
    setMessage(`${file.name} 저장됨`)
  }

  return (
    <div className="share-panel">
      <strong className="admin-sub">인스타 공유 이미지</strong>
      <div className="share-buttons">
        {FORMATS.map((f) => (
          <button key={f} onClick={() => send(f)} disabled={!files[f]} aria-label={`${SHARE_FORMATS[f].label} 이미지 저장`}>
            {thumbs[f] ? <img src={thumbs[f]} alt="" className={`share-thumb share-${f}`} /> : <span className={`share-thumb share-${f}`} />}
            <span>{SHARE_FORMATS[f].label}</span>
          </button>
        ))}
      </div>
      {message && <p className="share-message">{message}</p>}
    </div>
  )
}
