import { ArrayBufferTarget, Muxer } from 'mp4-muxer'
import { storyFrames } from './shareImage.js'

// ─────────────────────────────────────────────────────────────
// 스토리 영상 파일 만들기 (2026-12-17 JONN 요청).
// 장면 그리기는 src/shareImage.js 의 storyFrames 가 하고, 여기서는 장면들을 동영상 한 편으로 묶는다.
// 비유: storyFrames 가 플립북 한 장 한 장을 그리면, 여기서 그 장들을 차례로 찍어 필름(MP4)으로 감는다.
//  1) 되도록 MP4(H.264): 인스타그램·카톡이 가장 잘 받는 형식.
//     브라우저의 동영상 압축기(WebCodecs VideoEncoder)로 장면을 하나씩 넣고, mp4-muxer 가 파일 상자에 담는다.
//     실제 시간(7초)을 기다리지 않고 컴퓨터가 할 수 있는 만큼 빨리 만든다.
//  2) 압축기가 없는 브라우저: 화면 녹화기(MediaRecorder)로 7초 동안 실제로 틀면서 녹화한다 (MP4가 안 되면 WebM).
// ─────────────────────────────────────────────────────────────

const BITRATE = 8_000_000 // 8Mbps: 점이 많은 그림이라 넉넉하게 (7초 ≈ 7MB 이하)

// onProgress(0~1): 만드는 중 몇 % 인지
// shopList: 짬뽕집 목록 (짬뽕 영상에서 메뉴별 최고 집 이름표를 띄운다)
export async function storyVideoFile(starMap, { mode = 'travel', shops = 0, shopList = [], onProgress } = {}) {
  const job = await storyFrames(starMap, { mode, shops, shopList })
  const canvas = document.createElement('canvas')
  canvas.width = job.w
  canvas.height = job.h
  const ctx = canvas.getContext('2d')
  const made = (await encodeMp4(job, canvas, ctx, onProgress).catch(() => null)) ?? (await record(job, canvas, ctx, onProgress))
  const d = new Date()
  const two = (n) => String(n).padStart(2, '0')
  const day = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`
  const kind = mode === 'jj' ? 'jjamppong-' : ''
  return new File([made.blob], `jt-map-${kind}story-${day}.${made.ext}`, { type: made.blob.type })
}

// 1) WebCodecs + mp4-muxer: 못 하면 null
async function encodeMp4(job, canvas, ctx, onProgress) {
  if (typeof window.VideoEncoder === 'undefined') return null
  // H.264 High → Main → Baseline 순서로, 이 기기가 되는 것 (레벨 4.0 = 1080×1920 까지)
  let config = null
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
    const c = { codec, width: job.w, height: job.h, bitrate: BITRATE, framerate: job.fps, avc: { format: 'avc' } }
    const { supported } = await window.VideoEncoder.isConfigSupported(c).catch(() => ({ supported: false }))
    if (supported) {
      config = c
      break
    }
  }
  if (!config) return null
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: job.w, height: job.h, frameRate: job.fps },
    fastStart: 'in-memory', // 파일 앞쪽에 목차를 둬서 받자마자 재생되게
  })
  let failed = null
  const encoder = new window.VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => (failed = e),
  })
  encoder.configure(config)
  const step = 1e6 / job.fps // 장면 하나의 길이 (마이크로초)
  for (let i = 0; i < job.frames; i++) {
    if (failed) throw failed
    job.draw(ctx, i)
    const frame = new window.VideoFrame(canvas, { timestamp: Math.round(i * step), duration: Math.round(step) })
    encoder.encode(frame, { keyFrame: i % (job.fps * 2) === 0 })
    frame.close()
    onProgress?.((i + 1) / job.frames)
    // 압축기가 밀리면 잠깐 기다린다 (메모리가 넘치지 않게), 화면도 숨 쉴 틈을 준다
    while (encoder.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5))
    if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0))
  }
  await encoder.flush()
  if (failed) throw failed
  encoder.close()
  muxer.finalize()
  return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4' }
}

// 2) 화면 녹화기로 실제 시간 동안 틀면서 녹화
async function record(job, canvas, ctx, onProgress) {
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
  const type = types.find((t) => window.MediaRecorder.isTypeSupported?.(t))
  if (!type) throw new Error('이 브라우저는 영상을 만들 수 없어요')
  job.draw(ctx, 0)
  const stream = canvas.captureStream(job.fps)
  const recorder = new window.MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITRATE })
  const parts = []
  recorder.ondataavailable = (e) => e.data.size && parts.push(e.data)
  const done = new Promise((resolve) => (recorder.onstop = resolve))
  recorder.start()
  const t0 = performance.now()
  await new Promise((resolve) => {
    const tick = () => {
      const i = Math.floor(((performance.now() - t0) / 1000) * job.fps)
      if (i >= job.frames) return resolve()
      job.draw(ctx, i)
      onProgress?.(i / job.frames)
      setTimeout(tick, 1000 / job.fps / 2)
    }
    tick()
  })
  recorder.stop()
  await done
  stream.getTracks().forEach((t) => t.stop())
  const base = type.split(';')[0]
  return { blob: new Blob(parts, { type: base }), ext: base === 'video/mp4' ? 'mp4' : 'webm' }
}
