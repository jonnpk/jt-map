import { supabaseConfigError, supabaseProjectRef } from './supabase.js'

// 방문 기록을 못 불러왔을 때 지도 가운데에 뜨는 안내 카드.
// 가장 흔한 이유는 Supabase 무료 플랜이 오래 안 쓰여서 잠든(일시정지) 경우다.
// - 일반 화면: 방문자에게 "잠시 뒤에 다시 와 주세요"
// - /admin: 주인(JONN)에게 깨우는 방법과 Supabase 대시보드 바로가기
export default function DbNotice({ admin }) {
  if (supabaseConfigError) {
    return (
      <div className="db-notice" role="alert">
        <p className="db-notice-title">설정이 비어 있어요</p>
        <p>{supabaseConfigError}</p>
      </div>
    )
  }

  return (
    <div className="db-notice" role="alert">
      <p className="db-notice-title">방문 기록을 불러오지 못했어요</p>
      <p>데이터 서버가 잠시 쉬고 있어요. 조금 뒤에 새로고침해 주세요.</p>
      {admin && (
        <p className="db-notice-admin">
          Supabase 무료 플랜은 오래 안 쓰면 잠들어요. 대시보드에서 프로젝트가 Paused 인지 보고{' '}
          <b>Resume project</b>를 눌러 깨워 주세요. 깨운 뒤 1~2분 지나면 돌아와요.
        </p>
      )}
      <div className="db-notice-actions">
        <button type="button" onClick={() => window.location.reload()}>
          다시 불러오기
        </button>
        {admin && supabaseProjectRef && (
          <a
            href={`https://supabase.com/dashboard/project/${supabaseProjectRef}`}
            target="_blank"
            rel="noreferrer"
          >
            Supabase 대시보드 ↗
          </a>
        )}
      </div>
    </div>
  )
}
