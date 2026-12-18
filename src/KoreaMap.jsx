import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as d3 from 'd3'
import { GU_LINE_TRAVEL, MOBILE_INSET_TOP, MOBILE_MAX, buildGrid, drawBase, drawBorders, drawOverlay, makeLayout, paintRegions, regionAt } from './dotGrid.js'
import { makeRegions, rewind } from './regions.js'
import { colorOf, glows, starsOf, starText } from './visitStatus.js'
import Stars from './Stars.jsx'
import PlaceList from './PlaceList.jsx'
import { ShopList } from './JjBits.jsx'
import { bowlName } from './jjamppong.js'
import { POUR_MS, STEAM_FROM, startSoupFx } from './soupFx.js'
import { GU_COLORS, GU_REGIONS, SEOUL_ID, isSeoulGu, loadSeoulGu } from './seoulGu.js'
import { SEOUL_BOX_SUB } from './texts.js'

const TOOLTIP_MAX_PLACES = 5 // 툴팁에는 이만큼만 보여주고 나머지는 "외 N곳"
const MAX_ZOOM = 8 // 가장 크게 확대했을 때 배율 (전국 화면의 8배)
const TAP_MOVE = 8 // 손가락·마우스가 이만큼(px) 넘게 움직이면 "누르기"가 아니라 "끌기"로 본다
// 지도 위에 떠 있는 것들 (짬뽕 건더기가 이 밑에 숨지 않게 자리를 잰다)
const FLOATING = '.hud-top, .hud-legend, .legend-rail, .rider, .zoom-ctrl, .credit, .admin-panel'
function floatingBoxes(canvas) {
  const c = canvas.getBoundingClientRect()
  return [...document.querySelectorAll(FLOATING)]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({ x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }))
}
const same = (a, b) => a.k === b.k && a.x === b.x && a.y === b.y
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

// "움직임 줄이기"를 켠 사람에게는 등장 애니메이션·날아가기를 건너뛴다
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// 첫 화면 등장 애니메이션 (가본 지역에 하나씩 불이 들어온다)
const INTRO_DELAY = 200 // 지도가 보이고 이만큼 쉬었다가 시작 (밀리초)
const INTRO_FLASH = '#F4FFD6' // 막 켜진 순간 한 번 번쩍이는 색 (전구가 켜질 때처럼)
// 지역이 많아도 1.5초 안에 끝 (2026-12-18 JONN: 2.2초는 답답해서 조금 빠르게)
const introDuration = (n) => Math.min(1500, 350 + n * 40)

// 랜덤 Pick으로 날아갈 때
const FLY_MS = 1500
const FLY_ZOOM = [2.5, 6] // 날아간 뒤 배율 범위 (지역 크기에 맞춰 이 안에서 고른다)

// 화면 전체를 덮는 도트 전광판 지도.
// - PC: 마우스를 올리면 그 지역에 흰 고리 + 커서 옆 툴팁 (이름, 별점, 인상적인 장소)
// - 클릭/탭: onPick(지역 정보) 를 불러 준다 (휴대폰 시트, PC 카드, 관리자 편집에 쓴다)
// - avoidBottom: 아래에서 올라온 시트가 고른 지역을 가리면 지도를 그만큼 위로 밀어 올린다
// - searchBar: 위쪽에 검색칸이 있는 화면(공개 화면)이면 휴대폰에서 지도를 조금 아래로
// - intro: 첫 화면 등장 애니메이션을 할지 (공개 화면). dataReady(방문 기록 도착) 후 한 번만.
//   켜지는 동안 onIntro(지금까지 켜진 지역 id들)를 불러 주고, 끝나면 onIntro(null).
// - focusStars: 범례에서 고른 별점. 그 별점인 지역만 빛나고, 그 지역만 누를 수 있다 (0 = 거르지 않음)
//   onClearFocus: 거르는 중에 지도 밖(바다·빈 곳)을 누르면 불러서 거르기를 푼다
// - fly: { id } 가 바뀌면 그 지역으로 지도가 날아가서 확대한다 (랜덤 Pick)
// - 확대·축소: 휴대폰은 두 손가락 벌리기·두 번 탭, PC는 마우스 휠·더블클릭·+/− 버튼, 끌면 이동
//   (d3-zoom이 손가락·마우스 움직임을 배율과 이동 거리로 바꿔 준다)
export default function KoreaMap({
  starMap,
  placesByRegion,
  onLoad,
  onPick,
  pickedId,
  avoidBottom = 0,
  ariaLabel,
  searchBar = false,
  intro = false,
  dataReady = false,
  onIntro,
  focusStars = 0,
  onClearFocus,
  fly = null,
  shopsByRegion = null, // 짬뽕 모드(시안): 툴팁에 장소 대신 짬뽕집
  mode = 'travel', // 'travel' | 'jj'. 짬뽕 모드면 바다 국물·건더기·김 효과, 바꾸는 순간 국물 붓기
}) {
  const boardRef = useRef(null)
  const baseRef = useRef(null)
  const overlayRef = useRef(null)
  const [features, setFeatures] = useState(null)
  const [guFeatures, setGuFeatures] = useState(null) // 서울 25개 구 (서울 상자, src/seoulGu.js)
  const [error, setError] = useState(null)
  const [size, setSize] = useState(null) // { w, h }
  const [hover, setHover] = useState(null) // { index, x, y }

  // 확대·이동 상태는 두 가지를 따로 들고 있다.
  // - live: 손가락을 움직이는 지금 이 순간의 상태 (1초에 60번 바뀐다)
  // - view: 점을 실제로 다시 찍어 둔 상태. 손을 뗀 뒤에만 바뀐다 (점 수만 개를 다시 계산하니까).
  // 손을 떼기 전까지는 이미 그려 둔 그림을 사진처럼 늘리고 옮겨서 보여 주고(미리보기),
  // 손을 떼면 그 배율에 맞게 점을 새로 찍는다. 지도 앱이 확대 후 선명한 타일을 다시 받아 오는 것과 같다.
  const [view, setView] = useState(d3.zoomIdentity)
  const liveRef = useRef(d3.zoomIdentity)
  const drawnRef = useRef(d3.zoomIdentity) // 지금 캔버스에 그려져 있는 상태
  const layerRef = useRef(null) // 손가락·휠을 받는 층 (d3-zoom을 붙인다)
  const zoomBoxRef = useRef(null) // 미리보기로 늘리고 옮기는 층
  const zoomRef = useRef(null)
  const pointersRef = useRef(new Set()) // 화면에 닿아 있는 손가락(또는 마우스) 수
  const tapRef = useRef(null) // 누르기 시작한 곳 { id, x, y }
  const [zoomK, setZoomK] = useState(1) // 버튼을 켜고 끄는 데 쓰는 현재 배율
  const introRef = useRef({ started: false, stop: null, delay: INTRO_DELAY }) // 등장 애니메이션 진행 상태
  const linesRef = useRef(null) // 시·도 경계선 캔버스 (점 위 투명 필름)
  const fxRef = useRef(null) // 짬뽕 모드 효과 캔버스 (src/soupFx.js)
  const modeRef = useRef(mode) // 바로 전에 그린 모드 (바뀌었는지 알려고)
  const pourRef = useRef(null) // 모드를 바꾼 순간 찍어 둔 예전 지도 { snapshot, dir }
  const [flying, setFlying] = useState(false) // 랜덤 Pick으로 날아가는 중

  // 1) 처음 한 번 지도 파일을 불러온다.
  useEffect(() => {
    fetch('/korea-sigun.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((geo) => {
        const list = geo.features.map(rewind)
        setFeatures(list)
        onLoad?.(makeRegions(list))
      })
      .catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 1-2) 서울 구 지도도 불러 둔다 (24KB). 못 불러와도 서울 상자만 빠진다.
  useEffect(() => {
    loadSeoulGu()
      .then((geo) => setGuFeatures(geo.features.map((f) => ({ ...rewind(f), properties: { ...f.properties, gu: true } }))))
      .catch((e) => console.warn('서울 구 지도를 불러오지 못했어요:', e.message))
  }, [])

  // 2) 화면 크기를 지켜보다가 바뀌면 다시 그린다.
  useLayoutEffect(() => {
    const el = boardRef.current
    if (!el) return
    let timer
    // 크기가 그대로면 같은 값을 둔다 (괜히 지도를 다시 계산하거나 등장 애니메이션을 끊지 않게)
    const measure = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }))
    }
    measure()
    const ro = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(measure, 120) // 창 크기를 끄는 동안 너무 자주 다시 계산하지 않게
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      clearTimeout(timer)
    }
  }, [])

  // 지도에 그리는 조각들: 전국 시·군 + 서울 상자에 들어갈 서울 25개 구 (여행·짬뽕 모드 모두, 2026-12-18)
  // 휴대폰은 서울 상자 없이, 서울을 누르면 뜨는 서울 팝업(src/SeoulPopup.jsx)에서 구를 고른다.
  const phone = !!size && size.w < MOBILE_MAX
  const withGu = guFeatures && !phone
  // 여행 모드 서울 상자: 별점 색 대신 구마다 다른 색 + 밝은 구 경계선 (2026-12-18 JONN, src/seoulGu.js)
  const travel = mode !== 'jj'
  const guColors = travel ? GU_COLORS : null
  const mapFeatures = useMemo(
    () => (features && withGu ? [...features, ...guFeatures] : features),
    [features, guFeatures, withGu],
  )
  const regions = useMemo(() => {
    if (!mapFeatures) return null
    const guById = new Map(GU_REGIONS.map((r) => [r.id, r]))
    return [...makeRegions(features), ...mapFeatures.slice(features.length).map((f) => guById.get(f.properties.id))]
  }, [features, mapFeatures])
  const grid = useMemo(
    () =>
      mapFeatures && size?.w && size?.h
        ? buildGrid(mapFeatures, size.w, size.h, makeLayout(size.w, size.h, { search: searchBar }), view)
        : null,
    [mapFeatures, size, searchBar, view],
  )
  const indexOf = useMemo(() => new Map(regions?.map((r, i) => [r.id, i]) ?? []), [regions])
  // 지도에 구가 없을 때(휴대폰) 구를 고르거나 구로 날아가면 전국 지도의 서울을 가리킨다
  const indexOfId = (id) => indexOf.get(id) ?? (isSeoulGu(id) ? indexOf.get(SEOUL_ID) : undefined)
  const pickedIndex = pickedId ? (indexOfId(pickedId) ?? -1) : -1
  // 범례에서 별점을 골라 거르는 중이면, 그 별점으로 빛나는 지역만 누르고(마우스를 올리고) 고를 수 있다.
  // 어둡게 꺼진 지역은 눌러도 바다를 누른 것과 같다.
  const canPick = useMemo(
    () => (focusStars && regions ? (i) => starsOf(starMap, regions[i].id) === focusStars : null),
    [focusStars, regions, starMap],
  )

  // 거르기를 켜고 끄면, 떠 있던 툴팁은 닫는다 (꺼진 지역 위에 툴팁이 남아 있지 않게)
  useEffect(() => setHover(null), [focusStars])

  // 미리보기: 그려 둔 그림(drawn)을 지금 상태(live)에 맞게 늘리고 옮긴다.
  function preview() {
    const el = zoomBoxRef.current
    if (!el) return
    const r = drawnRef.current
    const t = liveRef.current
    const s = t.k / r.k
    el.style.transform = same(r, t) ? '' : `translate(${t.x - r.x * s}px, ${t.y - r.y * s}px) scale(${s})`
  }

  // 3) 확대·축소 장치 달기. 화면 크기가 바뀌면 전국 화면으로 돌아간다 (지도 자리가 새로 정해지니까).
  useEffect(() => {
    if (!size?.w || !size?.h) return
    const extent = [
      [0, 0],
      [size.w, size.h],
    ]
    const zoom = d3
      .zoom()
      .scaleExtent([1, MAX_ZOOM])
      .extent(extent)
      .translateExtent(extent) // 지도 밖으로 멀리 끌고 나가지 못하게
      .on('zoom', (e) => {
        liveRef.current = e.transform
        setHover((h) => (h && e.sourceEvent ? null : h)) // 움직이는 동안 툴팁은 숨긴다
        preview()
      })
      .on('end', (e) => {
        setZoomK(e.transform.k)
        setView((v) => (same(v, e.transform) ? v : e.transform))
      })
    zoomRef.current = zoom
    const sel = d3.select(layerRef.current).call(zoom)
    sel.call(zoom.transform, d3.zoomIdentity)
    return () => {
      sel.interrupt().on('.zoom', null)
    }
  }, [size])

  // 4) 바탕 그림 (점 수만 개) — 격자(화면 크기·확대 정도)나 방문 기록, 거르는 별점이 바뀔 때만.
  //    새 그림을 그리는 순간 미리보기 늘림을 풀어야 깜빡이지 않아서, 화면에 보이기 전(LayoutEffect)에 한다.
  //    방문 기록이 처음 도착하면 (공개 화면) 가본 곳을 모두 끈 채로 그리고 등장 애니메이션을 시작한다.
  useLayoutEffect(() => {
    if (!grid) return
    // 등장 애니메이션 도중에 화면이 바뀌면(확대, 창 크기, 범례 누르기) 애니메이션은 끝내고 다 켠다
    introRef.current.stop?.()
    // 모드를 바꾼 순간: 예전 지도를 사진 찍어 두고(국물 붓기에 쓴다), 등장 애니메이션을 다시 한다.
    // 새 지역 불은 국물이 다 차오른 뒤에 켜지기 시작한다.
    if (modeRef.current !== mode) {
      modeRef.current = mode
      if (!reducedMotion() && drawnRef.current === grid.view) {
        const base = baseRef.current
        const snapshot = document.createElement('canvas')
        snapshot.width = base.width
        snapshot.height = base.height
        snapshot.getContext('2d').drawImage(base, 0, 0)
        pourRef.current = { snapshot, dir: mode === 'jj' ? 'up' : 'down' }
        introRef.current.started = false
        introRef.current.delay = POUR_MS
      }
    }
    drawnRef.current = grid.view
    const startIntro = intro && dataReady && !introRef.current.started
    if (startIntro) introRef.current.started = true
    const order = startIntro && !reducedMotion() ? introOrder(grid, regions, starMap) : []
    drawBase(baseRef.current, grid, mapFeatures, starMap, { focus: focusStars, dark: order.length > 0, colors: guColors })
    preview()
    const delay = introRef.current.delay
    introRef.current.delay = INTRO_DELAY
    if (order.length) introRef.current.stop = runIntro(order, delay)
    else if (startIntro) onIntro?.(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, mapFeatures, starMap, focusStars, dataReady, guColors])

  // 화면을 떠날 때 애니메이션도 멈춘다
  useEffect(() => () => introRef.current.stop?.(), [])

  // 짬뽕 모드 효과 (바다 국물 물결, 건더기, 김) + 모드를 바꾼 순간의 국물 붓기.
  // 바탕 그림 위 투명 필름(fxRef)에만 그린다. 확대·창 크기가 바뀌면 새 격자로 다시 시작.
  useEffect(() => {
    if (!grid) return
    const pour = pourRef.current
    pourRef.current = null
    const soup = mode === 'jj'
    const canvas = fxRef.current
    if (!soup && !pour) {
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
      return
    }
    const hot = regions
      ? regions.map((r, i) => (starsOf(starMap, r.id) >= STEAM_FROM ? i : -1)).filter((i) => i >= 0)
      : []
    return startSoupFx(canvas, grid, { hot, pour, soup, still: reducedMotion(), avoid: floatingBoxes(canvas) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, mode, starMap])

  // 등장 애니메이션: order 순서대로 지역에 불을 켠다. 멈추는 함수를 돌려준다.
  // 막 켜진 지역은 한 장면 동안 밝은 색으로 번쩍였다가 자기 색으로 바뀐다.
  function runIntro(order, delay = INTRO_DELAY) {
    const base = baseRef.current
    const g = grid
    const total = introDuration(order.length)
    const lit = new Set()
    let shown = 0
    let flashing = []
    let raf = 0
    let t0 = 0
    onIntro?.(lit)
    const colorFor = ({ index, stars }) => ({ index, color: colorOf(stars), glow: glows(stars) })
    const tick = (t) => {
      t0 ||= t
      const p = clamp((t - t0 - delay) / total, 0, 1)
      // 처음엔 조금 천천히, 갈수록 빠르게 켜진다 (차르르)
      const n = Math.round(order.length * p ** 1.25)
      const settle = flashing.map(colorFor)
      flashing = order.slice(shown, n)
      paintRegions(base, g, [...settle, ...flashing.map(({ index }) => ({ index, color: INTRO_FLASH }))])
      if (n > shown) {
        flashing.forEach((o) => lit.add(o.id))
        shown = n
        onIntro?.(new Set(lit))
      }
      if (p < 1 || flashing.length) raf = requestAnimationFrame(tick)
      else finish(false)
    }
    // 끝까지 갔거나 중간에 멈췄을 때: 바탕을 한 번 깨끗하게 다시 그리고 숫자도 전부 보여준다
    const finish = (redraw) => {
      cancelAnimationFrame(raf)
      introRef.current.stop = null
      if (redraw === false) drawBase(base, g, mapFeatures, starMap, { focus: focusStars, colors: guColors })
      onIntro?.(null)
    }
    raf = requestAnimationFrame(tick)
    return () => finish(true)
  }

  // 4-2) 시·도 경계선: 점 위 투명 필름 한 장에 옅게 (격자가 바뀔 때만 다시 긋는다)
  //      여행 모드 서울 상자 구 경계는 밝고 굵게 (구마다 색이 달라서 경계가 잘 보이게)
  useLayoutEffect(() => {
    if (grid) drawBorders(linesRef.current, grid, travel ? GU_LINE_TRAVEL : null)
  }, [grid, travel])

  // 5) 고리 덧그리기 — 마우스/선택이 바뀔 때마다 (가벼움)
  useLayoutEffect(() => {
    if (!grid) return
    drawOverlay(overlayRef.current, grid, [
      { index: hover && hover.index !== pickedIndex ? hover.index : -1, strong: false },
      { index: pickedIndex, strong: true },
    ])
  }, [grid, hover, pickedIndex])

  // 6) 다른 곳(검색 등)에서 고른 지역이 확대된 화면 밖에 있으면 그쪽으로 지도를 옮긴다.
  useEffect(() => {
    if (!grid || pickedIndex < 0 || grid.view.k === 1) return
    const [cx, cy] = grid.centroids[pickedIndex]
    const bottom = grid.h - avoidBottom
    const m = 40
    if (cx > m && cx < grid.w - m && cy > m && cy < bottom - m) return
    const k = grid.view.k
    d3.select(layerRef.current)
      .transition()
      .duration(400)
      .call(zoomRef.current.translateBy, (grid.w / 2 - cx) / k, (bottom / 2 - cy) / k)
    // 고른 지역이 바뀔 때만 (확대할 때마다 끌려가면 안 되니까)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedIndex])

  // 7) 랜덤 Pick: 고른 지역으로 지도가 날아간다. 멀리 있으면 한 번 물러났다가 다가간다
  //    (d3가 비행기처럼 "높이 떴다가 내려앉는" 길을 계산해 준다). 지역 크기에 맞춰 배율을 고른다.
  useEffect(() => {
    if (!fly || !grid) return
    const i = indexOfId(fly.id)
    if (i == null) return
    const V = grid.view
    // 지역 점들이 차지하는 네모 (확대 전 기준 좌표로 바꿔서)
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const c of grid.cellsOf[i]) {
      const x = ((c % grid.cols) + 0.5) * grid.cell
      const y = (Math.floor(c / grid.cols) + 0.5) * grid.cell
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
    if (x0 === Infinity) [x0, x1, y0, y1] = [grid.centroids[i][0], grid.centroids[i][0], grid.centroids[i][1], grid.centroids[i][1]]
    const toBase = (v, d) => (v - V[d]) / V.k
    const cx = toBase((x0 + x1) / 2, 'x')
    const cy = toBase((y0 + y1) / 2, 'y')
    const bw = (x1 - x0) / V.k + grid.cell
    const bh = (y1 - y0) / V.k + grid.cell
    const { rect } = grid
    const k = clamp(Math.min((rect.w * 0.3) / bw, (rect.h * 0.3) / bh), ...FLY_ZOOM)
    // 휴대폰은 아래에서 시트가 올라오니까 지도 자리의 위쪽에, PC는 지도 자리 한가운데에
    const mx = rect.x + rect.w / 2
    const my = grid.mobile ? rect.y + (grid.h - rect.y) * 0.28 : rect.y + rect.h / 2
    const zoom = zoomRef.current
    const extent = [
      [0, 0],
      [grid.w, grid.h],
    ]
    const target = zoom.constrain()(d3.zoomIdentity.translate(mx - cx * k, my - cy * k).scale(k), extent, extent)
    setFlying(true)
    setHover(null)
    d3.select(layerRef.current)
      .transition()
      .duration(reducedMotion() ? 0 : FLY_MS)
      .call(zoom.transform, target)
      .on('end interrupt', () => setFlying(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fly])

  // +/− 버튼과 "전체" 버튼
  function zoomBy(factor) {
    d3.select(layerRef.current).transition().duration(250).call(zoomRef.current.scaleBy, factor)
  }
  function zoomReset() {
    d3.select(layerRef.current).transition().duration(300).call(zoomRef.current.transform, d3.zoomIdentity)
  }

  // 화면 좌표 → 격자 좌표 (지도가 위로 밀려 올라가 있거나, 확대 미리보기 중이어도 맞게)
  const local = (e) => {
    const box = overlayRef.current.getBoundingClientRect()
    const s = liveRef.current.k / drawnRef.current.k
    return [(e.clientX - box.left) / s, (e.clientY - box.top) / s]
  }

  function handleMove(e) {
    if (e.pointerType !== 'mouse' || !grid) return // 휴대폰 탭이 흉내 내는 "가짜 마우스"는 무시
    if (e.buttons) return setHover(null) // 끌어서 옮기는 중
    const [x, y] = local(e)
    const index = regionAt(grid, x, y, 2, canPick)
    setHover(index >= 0 ? { index, x: e.clientX, y: e.clientY } : null)
  }

  // "누르기"(탭·클릭)인지 "끌기·벌리기"인지 직접 가린다:
  // 손가락 하나로 눌렀다가 거의 안 움직이고 뗐을 때만 지역을 고른다.
  function handleDown(e) {
    pointersRef.current.add(e.pointerId)
    const single = pointersRef.current.size === 1 && e.button === 0
    tapRef.current = single ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
  }

  function handleUp(e) {
    pointersRef.current.delete(e.pointerId)
    const tap = tapRef.current
    tapRef.current = null
    if (!tap || tap.id !== e.pointerId || !grid) return
    if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_MOVE) return
    const [x, y] = local(e)
    const radius = e.pointerType === 'mouse' ? 2 : 3
    const index = regionAt(grid, x, y, radius, canPick)
    if (index >= 0) return onPick?.(regions[index])
    // 별점 거르기 중에 어둡게 꺼진 지역을 눌렀으면 아무 일도 안 한다
    if (canPick && regionAt(grid, x, y, 0) >= 0) return
    // 지도 밖(바다·빈 곳)을 누르면: 열린 카드(시트)를 닫고, 별점 거르기도 푼다
    onPick?.(null)
    onClearFocus?.()
  }

  function handleCancel(e) {
    pointersRef.current.delete(e.pointerId)
    tapRef.current = null
  }

  // 시트가 고른 지역을 가리면 지도를 위로 밀어 올린다.
  let shift = 0
  if (grid && pickedIndex >= 0 && avoidBottom > 0 && !flying) {
    const limit = grid.h - avoidBottom - 28
    const [, cy] = grid.centroids[pickedIndex]
    shift = Math.max(0, cy - limit)
  }

  // 이미 클릭해서 카드로 열어 둔 지역 위에서는 툴팁을 또 띄우지 않는다.
  const hovered = hover && hover.index !== pickedIndex && regions[hover.index]
  const hoveredPlaces = hovered && !shopsByRegion ? (placesByRegion?.get(hovered.id) ?? []) : []
  const hoveredShops = hovered && shopsByRegion ? (shopsByRegion.get(hovered.id) ?? []) : []
  const hoveredStars = hovered ? starsOf(starMap, hovered.id) : 0
  const noStatus = hovered && travel && hovered.gu // 여행 모드 서울 구는 별점이 없다 (별점은 서울 하나)

  // 툴팁이 화면 밖으로 나가면 커서의 왼쪽/위쪽으로 뒤집는다.
  let tipStyle
  if (hovered) {
    const lines = Math.min(hoveredPlaces.length || hoveredShops.length, TOOLTIP_MAX_PLACES + 1)
    const tipH = 44 + (lines ? 34 + lines * 21 : 0)
    const flipX = hover.x + 16 + 300 > (size?.w ?? 0)
    const flipY = hover.y + 16 + tipH > (size?.h ?? 0) - 8
    tipStyle = {
      left: hover.x,
      top: hover.y,
      transform: `translate(${flipX ? 'calc(-100% - 16px)' : '16px'}, ${flipY ? 'calc(-100% - 16px)' : '16px'})`,
    }
  }

  return (
    <div className="board" ref={boardRef}>
      {error && <p className="map-message">지도를 불러오지 못했어요 ({error})</p>}
      {!error && !grid && <p className="map-message">지도를 불러오는 중…</p>}
      <div ref={layerRef} className="board-layer" style={{ transform: `translateY(${-shift}px)` }}>
        <div ref={zoomBoxRef} className="board-zoom">
          <canvas ref={baseRef} className="board-canvas" aria-hidden="true" />
          <canvas ref={linesRef} className="board-canvas board-fx" aria-hidden="true" />
          <canvas ref={fxRef} className="board-canvas board-fx" aria-hidden="true" />
          <canvas
            ref={overlayRef}
            className="board-canvas board-touch"
            role="img"
            aria-label={ariaLabel}
            style={{ cursor: hover ? 'pointer' : zoomK > 1 ? 'grab' : 'default' }}
            onPointerMove={handleMove}
            onPointerLeave={() => setHover(null)}
            onPointerDown={handleDown}
            onPointerUp={handleUp}
            onPointerCancel={handleCancel}
          />
          {grid && (
            <>
              <span className="inset-label" style={{ left: grid.inset.x + 6, top: grid.inset.y + 4 }}>
                울릉도
              </span>
              <span className="inset-label" style={{ left: grid.dokdo[0] - 9, top: grid.dokdo[1] + 6 }}>
                독도
              </span>
              {grid.seoul && (
                <span className="inset-label seoul-label" style={{ left: grid.seoul.x + 6, top: grid.seoul.y + 4 }}>
                  서울 <small>{SEOUL_BOX_SUB[mode]}</small>
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {grid && (
        <div
          className={zoomK > 1 ? 'zoom-ctrl is-zoomed' : 'zoom-ctrl'}
          aria-label="지도 확대·축소"
          // 휴대폰: 오른쪽 위 울릉도·독도 상자 바로 아래에 붙인다 (상자 위치는 지도 자리마다 달라서 여기서 잰다)
          style={grid.mobile ? { top: grid.rect.y + MOBILE_INSET_TOP + grid.insetSize[1] + 12 } : undefined}
        >
          <button type="button" className="zoom-in" onClick={() => zoomBy(2)} disabled={zoomK >= MAX_ZOOM} aria-label="확대">
            +
          </button>
          <button type="button" className="zoom-out" onClick={() => zoomBy(0.5)} disabled={zoomK <= 1} aria-label="축소">
            −
          </button>
          <button type="button" className="zoom-reset" onClick={zoomReset} disabled={zoomK <= 1} aria-label="전국 보기">
            전국
          </button>
        </div>
      )}

      {hovered && (
        <div className="tooltip" style={tipStyle}>
          <div className="tooltip-head">
            <b>{hovered.label}</b>
            {hovered.sidoShort && <span className="tooltip-sub"> · {hovered.sidoShort}</span>}
            {noStatus ? null : hoveredStars ? (
              <span className="tooltip-stars">
                <Stars value={hoveredStars} size={11} />
                {/* 짬뽕은 그릇 그림만 (빈 그릇 칸이 있어서 숫자가 없어도 3개 중 몇 개인지 보인다) */}
                {shopsByRegion ? bowlName(hoveredStars) : starText(hoveredStars)}
              </span>
            ) : (
              <span className="tooltip-sub"> · {shopsByRegion ? '안 먹어봄' : '안 가봄'}</span>
            )}
          </div>
          {hoveredShops.length > 0 && (
            <>
              <ShopList shops={hoveredShops} compact showGu={hovered.id === SEOUL_ID} />
              <p className="tooltip-hint">클릭하면 한 줄 평·네이버 지도</p>
            </>
          )}
          {hoveredPlaces.length > 0 && (
            <>
              <PlaceList places={hoveredPlaces} max={TOOLTIP_MAX_PLACES} showGu={hovered.id === SEOUL_ID} />
              {hoveredPlaces.some((p) => p.naver_url) && (
                <p className="tooltip-hint">클릭하면 네이버 지도 링크</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

// 등장 애니메이션에서 불이 켜지는 순서: 가본 지역을 북쪽에서 남쪽으로 (전광판을 위에서부터 훑듯이).
// 조금씩 순서를 섞어서 줄 맞춰 켜지는 것보다 자연스럽게 "차르르" 켜지게 한다.
function introOrder(grid, regions, starMap) {
  if (!regions) return []
  return regions
    .map((r, index) => ({ index, id: r.id, stars: starsOf(starMap, r.id) }))
    .filter((o) => o.stars > 0 && grid.cellsOf[o.index].length > 0)
    .map((o) => ({ ...o, y: grid.centroids[o.index][1] + (Math.random() - 0.5) * grid.h * 0.12 }))
    .sort((a, b) => a.y - b.y)
}
