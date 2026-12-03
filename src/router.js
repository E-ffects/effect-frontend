import { createRouter, createWebHistory } from 'vue-router'
import { auth, homePath, NOT_READY } from './lib/state'
import { restoreQuery, saveQuery } from './lib/persist'

const routes = [
  { path: '/', redirect: () => (auth.token ? homePath() : '/login') },
  { path: '/login', component: () => import('./views/LoginView.vue'), meta: { public: true, bare: true } },
  // 공개 회원가입 API가 없어져 가입 화면은 열지 않는다 (SignupView 코드는 남겨 둠)
  { path: '/signup', redirect: '/login' },
  { path: '/error', component: () => import('./views/ErrorView.vue'), meta: { public: true, bare: true } },
  { path: '/m', component: () => import('./views/MobileChatView.vue'), meta: { bare: true } },
  { path: '/quality/dashboard', component: () => import('./views/QualityDashboard.vue'), meta: { role: 'QUALITY' } },
  { path: '/cs/dashboard', component: () => import('./views/CsDashboard.vue'), meta: { role: 'CS' } },
  { path: '/rmas', component: () => import('./views/RmaList.vue') },
  { path: '/rmas/:rmaId/case', component: () => import('./views/CaseView.vue') },
  { path: '/quality/approvals', component: () => import('./views/ApprovalsView.vue'), meta: { role: 'QUALITY' } },
  { path: '/cs/intake', component: () => import('./views/IntakeView.vue'), meta: { role: 'CS' } },
  { path: '/quality/patterns', component: () => import('./views/PatternsView.vue'), meta: { role: 'QUALITY' } },
  { path: '/quality/reports', component: () => import('./views/ReportsView.vue'), meta: { role: 'QUALITY' } },
  { path: '/quality/recurrence', component: () => import('./views/RecurrenceView.vue'), meta: { role: 'QUALITY' } },
  { path: '/:pathMatch(.*)*', redirect: '/error?code=404' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.path === from.path) return false
    return { top: 0, left: 0 }
  },
})

router.beforeEach((to, from) => {
  if (to.meta.public) return true
  if (!auth.token) return { path: '/login', query: { redirect: to.fullPath } }
  if (typeof window !== 'undefined' && window.innerWidth < 768 && to.path !== '/m') return '/m'
  if (to.meta.role && to.meta.role !== auth.user?.role) return { path: '/error', query: { code: 403 } }
  if (NOT_READY.has(to.path)) return homePath() // 백엔드가 아직 없는 화면 (북마크·이전 링크)
  return restoreQuery(to, from) || true // 필터 기억 (대시보드 기간·RMA 조회·불량 패턴·알림·재발)
})

router.afterEach((to) => saveQuery(to))

export default router
