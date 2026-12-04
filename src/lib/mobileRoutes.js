// PC 주소 → 모바일 주소. 모바일 주소(/m…)와 공개 화면은 그대로 둔다(null)
const SAME = {
  '/quality/dashboard': '/m',
  '/cs/dashboard': '/m',
  '/rmas': '/m/search',
  '/quality/approvals': '/m/approvals',
  '/quality/recurrence': '/m/alerts',
  '/quality/patterns': '/m/patterns',
  '/quality/reports': '/m/reports',
}

export function toMobile(to) {
  const { path, query } = to
  if (path === '/m' || path.startsWith('/m/')) {
    // 예전 공유 링크 /m?rmaId=… · /m?patternId=…
    if (path === '/m' && query.rmaId) return { path: `/m/rma/${query.rmaId}` }
    if (path === '/m' && query.patternId) return { path: '/m/patterns', query: { patternId: query.patternId } }
    return null
  }
  if (path === '/') return { path: '/m' }
  const rma = path.match(/^\/rmas\/([^/]+)\/case$/)
  if (rma) return { path: `/m/rma/${rma[1]}` }
  if (path === '/rmas' && query.open) return { path: `/m/rma/${query.open}` }
  if (SAME[path]) return { path: SAME[path], query }
  return { path: '/m', query: { pc: path } } // 모바일에 없는 화면(접수 등)
}
