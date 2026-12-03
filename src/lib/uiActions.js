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

/** 적용할 수 있는 조작만 { path, query, summary }로 돌려준다 */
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
      return { path: a.path, query, summary: a.summary || '' }
    })
}

/** 첫 번째 조작을 적용하고 그 요약을 돌려준다. 적용할 것이 없으면 null */
export function applyActions(router, actions, role) {
  const [first] = allowedActions(actions, role)
  if (!first) return null
  router.push({ path: first.path, query: first.query })
  return first.summary
}
