import { useEffect, useState } from 'react'
import { SHARE_FORMATS, VIDEO, shareImageFile } from './shareImage.js'

// 이 브라우저에서 영상을 만들 수 있는지 (동영상 압축기 또는 화면 녹화기가 있으면)
const canMakeVideo = () =>
  typeof window !== 'undefined' &&
  (typeof window.VideoEncoder !== 'undefined' ||
    (typeof window.MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream))

const FORMATS = ['feed', 'story']
const NO_SHOPS = []

// 지금 지도를 인스타용 사진으로 미리 만들어 작은 그림으로 보여주고, 누르면
//  - 휴대폰: 공유 창이 열린다 (인스타그램·카톡으로 바로 보내거나 "이미지 저장")
//  - PC: PNG 파일로 내려받는다
// 미리 만들어 두는 이유: 휴대폰 공유 창은 "누른 바로 그 순간"에만 열 수 있어서,
// 누른 뒤에 그림을 만들기 시작하면 너무 늦다고 거절당하기 때문.
// 관리자 판(AdminPanel.jsx)과 공개 화면의 공유하기 창(ShareButton.jsx)이 같이 쓴다.
// mode: 'travel' 여행 지도 | 'jj' 짬뽕 지도 / shops: 기록한 짬뽕집 수 (짬뽕 그림 글자)
// shopList: 짬뽕집 목록 (짬뽕 그림·스토리 영상의 메뉴별 최고 집 이름표)
// title: 위에 붙는 제목 (없으면 안 붙는다)
// 전국 지도 공유(city 없음)에는 아래에 "스토리 영상" 단추가 하나 더 있다 (src/shareVideo.js).
//   영상은 만드는 데 몇 초 걸려서 미리 만들지 않고, 한 번 눌러 만들고 → 다 되면 한 번 더 눌러 공유·저장한다.
// city: 도시 카드 그림으로 만들 때 { region, stars, places, shops } (도시 정보의 공유하기, CityShare.jsx). 바뀔 때만 다시 그리게 useMemo로 넘긴다.
export default function SharePanel({ starMap, mode = 'travel', shops = 0, shopList = NO_SHOPS, city = null, title = '인스타 공유 이미지', className = '' }) {
  const [files, setFiles] = useState({}) // { feed: File, story: File }
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    setFiles({})
    setMessage('')
    Promise.all(FORMATS.map((f) => shareImageFile(f, starMap, { mode, shops, shopList, city })))
      .then((list) => !cancelled && setFiles(Object.fromEntries(FORMATS.map((f, i) => [f, list[i]]))))
      .catch((e) => !cancelled && setMessage(`이미지를 만들지 못했어요: ${e.message}`))
    return () => {
      cancelled = true
    }
  }, [starMap, mode, shops, shopList, city])

  // 작은 미리보기 그림 주소 (화면에서 사라지면 정리)
  const [thumbs, setThumbs] = useState({})
  useEffect(() => {
    const urls = Object.fromEntries(Object.entries(files).map(([f, file]) => [f, URL.createObjectURL(file)]))
    setThumbs(urls)
    return () => Object.values(urls).forEach(URL.revokeObjectURL)
  }, [files])

  // 스토리 영상: { status: 'idle' | 'making' | 'ready' | 'error', progress, file, url }
  const [video, setVideo] = useState({ status: 'idle' })
  const withVideo = !city && canMakeVideo()
  useEffect(() => {
    setVideo({ status: 'idle' })
  }, [starMap, mode, shops, shopList])
  useEffect(() => () => video.url && URL.revokeObjectURL(video.url), [video.url])

  async function makeVideo() {
    setMessage('')
    setVideo({ status: 'making', progress: 0 })
    try {
      // 영상 도구(src/shareVideo.js)는 처음 누를 때만 받는다 (사이트 첫 화면을 가볍게)
      const { storyVideoFile } = await import('./shareVideo.js')
      const file = await storyVideoFile(starMap, { mode, shops, shopList, onProgress: (p) => setVideo((v) => ({ ...v, progress: p })) })
      setVideo({ status: 'ready', file, url: URL.createObjectURL(file) })
    } catch (e) {
      setVideo({ status: 'error' })
      setMessage(`영상을 만들지 못했어요: ${e.message}`)
    }
  }

  function send(format) {
    return sendFile(files[format], thumbs[format])
  }

  async function sendFile(file, url) {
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
    a.href = url
    a.download = file.name
    a.click()
    setMessage(`${file.name} 저장됨`)
  }

  return (
    <div className={`share-panel ${className}`}>
      {title && <strong className="admin-sub">{title}</strong>}
      <div className="share-buttons">
        {FORMATS.map((f) => (
          <button key={f} type="button" onClick={() => send(f)} disabled={!files[f]} aria-label={`${SHARE_FORMATS[f].label} 이미지 공유·저장`}>
            {thumbs[f] ? (
              <img src={thumbs[f]} alt="" className={`share-thumb share-${f}`} />
            ) : (
              <span className={`share-thumb share-${f} is-loading`} />
            )}
            <span>{SHARE_FORMATS[f].label}</span>
          </button>
        ))}
      </div>
      {withVideo && (
        <button
          type="button"
          className={`share-video is-${video.status}`}
          onClick={() => (video.status === 'ready' ? sendFile(video.file, video.url) : video.status !== 'making' && makeVideo())}
          disabled={video.status === 'making'}
          aria-label={video.status === 'ready' ? '스토리 영상 공유·저장' : '스토리 영상 만들기'}
        >
          {video.status === 'ready' ? (
            <video src={video.url} className="share-thumb share-story" autoPlay muted loop playsInline />
          ) : thumbs.story ? (
            <span className="share-video-poster">
              <img src={thumbs.story} alt="" className="share-thumb share-story" />
              <i aria-hidden="true">▶</i>
            </span>
          ) : (
            <span className="share-thumb share-story is-loading" />
          )}
          <span className="share-video-text">
            <b>스토리 영상 {VIDEO.seconds}초</b>
            <small>
              {video.status === 'making'
                ? `만드는 중… ${Math.round((video.progress ?? 0) * 100)}%`
                : video.status === 'ready'
                  ? '눌러서 공유·저장'
                  : '지역이 하나씩 켜지는 영상 · 눌러서 만들기'}
            </small>
            {video.status === 'making' && (
              <span className="share-video-bar" aria-hidden="true">
                <span style={{ width: `${Math.round((video.progress ?? 0) * 100)}%` }} />
              </span>
            )}
          </span>
        </button>
      )}
      {message && (
        <p className="share-message" role="status">
          {message}
        </p>
      )}
    </div>
  )
}
