// 에이전트가 보낸 화면 조작(actions)을 검사하고 적용한다.
// 화면의 기간·필터는 URL 쿼리에 있으므로 조작은 곧 이동이다. AI와 Spring이 이미 걸렀지만 여기서 한 번 더 확인한다:
// 아래 표(화면이 읽는 키)에 없는 경로·키·역할은 적용하지 않는다.

const PATHS = {
  '/quality/dashboard': { role: 'QUALITY', keys: ['from', 'to'] },
  '/cs/dashboard': { role: 'CS', keys: ['from', 'to'] },
  '/cs/intake': { role: 'CS', keys: [] },
  '/quality/approvals': { role: 'QUALITY', keys: [] },
  '/rmas': { role: null, keys: ['q', 'product', 'defectType', 'classification', 'status', 'severity', 'recurrence', 'from', 'to', 'overDays'] },
  '/quality/patterns': { role: 'QUALITY', keys: ['from', 'to', 'product'] },
  '/quality/recurrence': { role: 'QUALITY', keys: ['tab'] },
  '/quality/reports': { role: 'QUALITY', keys: ['mode'] },
}
const RMA_CASE_RE = /^\/rmas\/RMA-\d{4,6}\/case$/
const QUALITY_ONLY_KEYS = ['severity', 'recurrence']

const DEFAULT_LABELS = {
  '/quality/dashboard': '품질 대시보드 열기',
  '/cs/dashboard': '고객대응 대시보드 열기',
  '/cs/intake': '반품 접수 열기',
  '/quality/approvals': '원인 판정 열기',
  '/rmas': 'RMA 조회 열기',
  '/quality/patterns': '불량 패턴 분석 열기',
  '/quality/recurrence': '알림 및 재발 관리 열기',
  '/quality/reports': 'AI 보고서 열기',
}

/** 적용할 수 있는 조작만 { path, query, summary, auto }로 돌려준다 (auto가 없거나 true면 자동 이동, false면 버튼 제안) */
export function allowedActions(actions, role) {
  if (!Array.isArray(actions)) return []
  return actions
    .filter((a) => {
      if (!a || a.type !== 'navigate' || typeof a.path !== 'string') return false
      if (RMA_CASE_RE.test(a.path)) return true
      const spec = PATHS[a.path]
      return Boolean(spec && (!spec.role || spec.role === role))
    })
    .map((a) => {
      const allowedKeys = PATHS[a.path]?.keys || []
      const query = {}
      for (const [k, v] of Object.entries(a.query || {})) {
        if (allowedKeys.includes(k) && typeof v === 'string' && v && (role === 'QUALITY' || !QUALITY_ONLY_KEYS.includes(k))) query[k] = v
      }
      return { path: a.path, query, summary: a.summary || '', auto: a.auto !== false }
    })
}

/** 자동 이동 대상(auto !== false) 첫 번째 조작만 적용하고 그 요약을 돌려준다. 없으면 null */
export function applyActions(router, actions, role) {
  const first = allowedActions(actions, role).find((a) => a.auto)
  if (!first) return null
  router.push({ path: first.path, query: first.query })
  return first.summary
}

/** 말풍선 아래 버튼으로 제안할 조작(auto === false)만 돌려준다 */
export function suggestedActions(actions, role) {
  return allowedActions(actions, role).filter((a) => !a.auto)
}

export function actionLabel(action) {
  if (action?.summary) return action.summary
  if (action?.path && RMA_CASE_RE.test(action.path)) {
    const id = action.path.split('/')[2]
    return `${id} 상세 열기`
  }
  return DEFAULT_LABELS[action?.path] || '관련 화면 열기'
}
