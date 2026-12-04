import { createRouter, createWebHistory } from 'vue-router'
import { auth, homePath, NOT_READY } from './lib/state'
import { restoreQuery, saveQuery } from './lib/persist'
import { toMobile } from './lib/mobileRoutes'

const routes = [
  { path: '/', redirect: () => (auth.token ? homePath() : '/login') },
  { path: '/login', component: () => import('./views/LoginView.vue'), meta: { public: true, bare: true } },
  // 공개 회원가입 API가 없어져 가입 화면은 열지 않는다 (SignupView 코드는 남겨 둠)
  { path: '/signup', redirect: '/login' },
  { path: '/error', component: () => import('./views/ErrorView.vue'), meta: { public: true, bare: true } },
  {
    path: '/m',
    component: () => import('./views/mobile/MobileLayout.vue'),
    meta: { bare: true },
    children: [
      { path: '', component: () => import('./views/mobile/MobileHome.vue'), meta: { title: '홈' } },
      { path: 'alerts', component: () => import('./views/mobile/MobileAlerts.vue'), meta: { title: '긴급' } },
      { path: 'search', component: () => import('./views/mobile/MobileSearch.vue'), meta: { title: '조회' } },
      { path: 'assistant', component: () => import('./views/mobile/MobileAssistant.vue'), meta: { title: '어시스턴트' } },
      { path: 'rma/:rmaId', component: () => import('./views/mobile/MobileRma.vue'), meta: { title: 'RMA 요약' } },
      { path: 'approvals', component: () => import('./views/mobile/MobileApprovals.vue'), meta: { title: '원인 판정', role: 'QUALITY' } },
      { path: 'patterns', component: () => import('./views/mobile/MobilePatterns.vue'), meta: { title: '불량 패턴', role: 'QUALITY' } },
      { path: 'actions', component: () => import('./views/mobile/MobileActions.vue'), meta: { title: '재발·대책', role: 'QUALITY' } },
      { path: 'reports', component: () => import('./views/mobile/MobileReports.vue'), meta: { title: 'AI 보고서', role: 'QUALITY' } },
    ],
  },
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
  // 휴대폰: PC 주소(공유 링크·북마크·어시스턴트 화면 이동)는 같은 내용의 모바일 화면으로 바꾼다
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    const mobile = toMobile(to)
    if (mobile) return mobile
  }
  if (to.meta.role && to.meta.role !== auth.user?.role) return { path: '/error', query: { code: 403 } }
  if (NOT_READY.has(to.path)) return homePath() // 백엔드가 아직 없는 화면 (북마크·이전 링크)
  return restoreQuery(to, from) || true // 필터 기억 (대시보드 기간·RMA 조회·불량 패턴·알림·재발)
})

router.afterEach((to) => saveQuery(to))

export default router
