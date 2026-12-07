// 한 지역의 "인상적인 장소" 목록. 모바일 시트, PC 카드, PC 툴팁이 함께 쓴다.
// - links = true  : 이름을 누르면 네이버 지도가 새 탭으로 열린다 (시트·카드)
// - links = false : 이름만 보여준다 (툴팁은 마우스를 따라다녀서 누를 수 없으니까)
// - max : 이 개수까지만 보여주고 나머지는 "외 N곳"으로 줄인다
export default function PlaceList({ places, links = false, max = Infinity }) {
  if (!places?.length) return null
  const shown = places.slice(0, max)
  const rest = places.length - shown.length

  return (
    <ul className="places">
      {shown.map((p) => (
        <li key={p.id}>
          <span className="place-tag">{p.category}</span>
          {links && p.naver_url ? (
            <a className="place-name" href={p.naver_url} target="_blank" rel="noopener noreferrer">
              {p.name}
              <span className="place-go" aria-label="네이버 지도에서 보기">
                ↗
              </span>
            </a>
          ) : (
            <span className="place-name">{p.name}</span>
          )}
        </li>
      ))}
      {rest > 0 && <li className="places-more">외 {rest}곳</li>}
    </ul>
  )
}
