import { useEffect, useMemo, useState } from 'react'
import * as d3 from 'd3'
import { STATUS_BY_KEY, statusOf } from './visitStatus.js'

// SVG 도화지의 기준 크기. 실제 화면에서는 CSS로 늘었다 줄었다 한다.
const WIDTH = 600
const HEIGHT = 800

// 지도 파일은 다각형 꼭짓점이 반시계 방향으로 저장돼 있는데,
// d3는 시계 방향을 "안쪽"으로 본다. 그래서 꼭짓점 순서를 뒤집어 준다.
function rewind(feature) {
  const g = feature.geometry
  const flip = (polygon) => polygon.map((ring) => [...ring].reverse())
  const coordinates =
    g.type === 'Polygon' ? flip(g.coordinates) : g.coordinates.map(flip)
  return { ...feature, geometry: { ...g, coordinates } }
}

// 화면에 보여줄 이름. 이름이 겹치는 지역(예: 고성군)은 시도를 앞에 붙인다.
function makeLabels(features) {
  const count = d3.rollup(features, (v) => v.length, (f) => f.properties.name)
  const labels = new Map()
  for (const f of features) {
    const { id, name, sido } = f.properties
    labels.set(id, count.get(name) > 1 ? `${sido} ${name}` : name)
  }
  return labels
}

// 진짜 마우스일 때만 true. 휴대폰 탭이 흉내 내는 "가짜 마우스 이동"에 강조가 꺼지지 않게 한다.
const isMouse = (e) => e.pointerType === 'mouse'

// onSelect가 있으면(관리자 화면) 지역을 클릭·키보드로 고를 수 있다.
export default function KoreaMap({ statusMap, onLoad, onSelect, selectedId }) {
  const [features, setFeatures] = useState(null)
  const [error, setError] = useState(null)
  const [hoveredId, setHoveredId] = useState(null)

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
        onLoad?.(list.map((f) => f.properties.id))
      })
      .catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 2) 위도·경도를 화면 좌표로 바꾸는 "펜"(path)을 만든다.
  const { path, labels } = useMemo(() => {
    if (!features) return {}
    const collection = { type: 'FeatureCollection', features }
    const projection = d3.geoMercator().fitSize([WIDTH, HEIGHT], collection)
    return { path: d3.geoPath(projection), labels: makeLabels(features) }
  }, [features])

  if (error) return <p className="map-message">지도를 불러오지 못했어요 ({error})</p>
  if (!features) return <p className="map-message">지도를 불러오는 중…</p>

  const hovered = features.find((f) => f.properties.id === hoveredId)
  const selected = features.find((f) => f.properties.id === selectedId)
  const select = (id) => onSelect?.({ id, label: labels.get(id) })

  // 휴대폰에는 "마우스 올리기"가 없어서, 탭하면 그 지역을 강조하고 이름을 보여준다.
  // 지도 바깥(바다)을 탭하면 강조를 지운다.
  const tap = (id) => {
    setHoveredId(id)
    select(id)
  }

  return (
    <div className="map-wrap">
      <svg
        className="korea-map"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="대한민국 시·군 지도"
        onPointerLeave={(e) => isMouse(e) && setHoveredId(null)}
        onClick={(e) => e.target === e.currentTarget && setHoveredId(null)}
      >
        <g>
          {features.map((f) => {
            const { id } = f.properties
            const status = STATUS_BY_KEY[statusOf(statusMap, id)]
            return (
              <path
                key={id}
                className="region"
                d={path(f)}
                fill={status.color}
                onPointerEnter={(e) => isMouse(e) && setHoveredId(id)}
                onClick={() => tap(id)}
                {...(onSelect && {
                  tabIndex: 0,
                  role: 'button',
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      select(id)
                    }
                  },
                })}
              >
                <title>{`${labels.get(id)} · ${status.label}`}</title>
              </path>
            )
          })}
        </g>

        {/* 강조된 지역의 테두리를 맨 위에 한 번 더 그려서 이웃에 가려지지 않게 한다. */}
        {selected && <path className="region-outline region-selected" d={path(selected)} />}
        {hovered && hoveredId !== selectedId && (
          <path className="region-outline" d={path(hovered)} />
        )}
      </svg>

      <div className="hover-name" aria-live="polite">
        {hovered
          ? `${labels.get(hoveredId)} · ${STATUS_BY_KEY[statusOf(statusMap, hoveredId)].label}`
          : ' '}
      </div>
    </div>
  )
}
