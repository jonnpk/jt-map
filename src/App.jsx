import KoreaMap from './KoreaMap.jsx'

export default function App() {
  return (
    <div className="app">
      <header className="header">
        <h1>국내여행 지도</h1>
      </header>

      <main className="map-area">
        <KoreaMap />
      </main>

      <footer className="footer">
        지도 데이터: 통계청 SGIS, vuski/admdongkor (CC BY 4.0)
      </footer>
    </div>
  )
}
