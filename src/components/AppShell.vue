<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertTriangle, BellRing, ChartNoAxesCombined, ClipboardList, FilePlus2, FileText, LayoutDashboard, LogOut, Menu, ShieldCheck, Sparkles, X } from 'lucide-vue-next'
import BrandMark from './BrandMark.vue'
import NotificationBell from './NotificationBell.vue'
import AgentPanel from './AgentPanel.vue'
import { api } from '@/lib/api'
import { useMeta } from '@/lib/meta'
import { aiState, auth, clearSession, NOT_READY } from '@/lib/state'

const router = useRouter()
const route = useRoute()
useMeta()
// 좁은 화면(lg 미만)에서는 사이드바가 서랍으로 열린다. 화면을 옮기면 닫는다
const navOpen = ref(false)
watch(() => route.fullPath, () => (navOpen.value = false))
const isQuality = computed(() => auth.user?.role === 'QUALITY')
const initials = computed(() => (auth.user?.name || '').slice(-2))

const menus = computed(() =>
  (isQuality.value
    ? [
        { to: '/quality/dashboard', label: '대시보드', icon: LayoutDashboard },
        { to: '/rmas', label: 'RMA 조회', icon: ClipboardList },
        { to: '/quality/approvals', label: '원인 판정', icon: ShieldCheck },
        { to: '/quality/patterns', label: '불량 패턴 분석', icon: ChartNoAxesCombined },
        { to: '/quality/recurrence', label: '알림 및 재발 관리', icon: BellRing },
        { to: '/quality/reports', label: 'AI 보고서', icon: FileText },
      ]
    : [
        { to: '/cs/dashboard', label: '대시보드', icon: LayoutDashboard },
        { to: '/rmas', label: 'RMA 조회', icon: ClipboardList },
        { to: '/cs/intake', label: '반품 접수', icon: FilePlus2 },
      ]).filter((m) => !NOT_READY.has(m.to)),
)

async function checkAi() {
  if (!auth.token) return
  try {
    const health = await api('/ai/health')
    // Spring GET /api/ai/health: {available, provider, status, db, llm}
    // 정상·장애는 available로만 판단한다. llm=off여도 available=true면 규칙 기반으로 동작 중
    aiState.available = health.available === true
    aiState.provider = health.llm === 'ok' ? 'LLM' : '규칙 기반'
  } catch {
    /* health 실패는 배너 상태를 바꾸지 않음 */
  }
}

let timer
onMounted(() => {
  checkAi()
  timer = setInterval(checkAi, 60000)
})
onBeforeUnmount(() => clearInterval(timer))

async function logout() {
  // 서버의 refresh 쿠키도 지운다. 실패해도 이 기기의 로그아웃은 진행한다
  await api('/auth/logout', { method: 'POST' }).catch(() => {})
  clearSession()
  router.push('/login')
}
</script>

<template>
  <!-- 사이드바와 같은 회색이 화면 바탕이고, 본문은 그 위에 둥근 판으로 얹힌다(데스크톱): 사이드바와 본문이 하나의 틀로 이어진다 -->
  <div class="flex min-h-screen overflow-x-clip bg-[#0f172a]">
    <!-- 좁은 화면: 서랍이 열렸을 때 뒤를 어둡게 -->
    <Transition enter-from-class="opacity-0" leave-to-class="opacity-0" enter-active-class="transition-opacity duration-200" leave-active-class="transition-opacity duration-200">
      <div v-if="navOpen" class="fixed inset-0 z-40 bg-black/40 lg:hidden" aria-hidden="true" @click="navOpen = false" />
    </Transition>

    <!-- 왼쪽 사이드바: 데스크톱에서는 화면 높이에 붙어 있고, 좁은 화면에서는 서랍 -->
    <aside
      :class="navOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'"
      class="fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col bg-[#0f172a] px-3 py-4 transition-transform duration-200 ease-[var(--ease-out)] lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:transition-none"
      aria-label="사이드바"
    >
      <div class="flex items-center justify-between px-2 pb-5 pt-1">
        <RouterLink to="/" class="flex items-center"><BrandMark dark /></RouterLink>
        <button class="grid size-8 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white lg:hidden" aria-label="메뉴 닫기" @click="navOpen = false"><X class="size-4" /></button>
      </div>

      <nav class="grid gap-1" aria-label="주 메뉴">
        <RouterLink
          v-for="m in menus"
          :key="m.to"
          :to="m.to"
          class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          active-class="!bg-white !font-semibold !text-[#0f172a] shadow-[0_1px_3px_rgb(15_23_42/0.25)]"
        >
          <component :is="m.icon" class="size-[18px] shrink-0" aria-hidden="true" />
          <span class="truncate">{{ m.label }}</span>
        </RouterLink>
      </nav>

      <!-- 아래: 로그인한 사람 -->
      <div class="mt-auto flex items-center gap-2.5 rounded-2xl bg-white/10 p-3 text-white ring-1 ring-white/10">
        <span class="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-[12px] font-bold text-white">{{ initials }}</span>
        <span class="min-w-0 flex-1 leading-tight">
          <b class="block truncate text-[14px] font-semibold text-white">{{ auth.user?.name }}</b>
          <span class="block truncate text-[12px] text-slate-300">{{ auth.user?.role_label }}</span>
        </span>
        <button class="grid size-8 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-white/15 hover:text-white" aria-label="로그아웃" title="로그아웃" @click="logout"><LogOut class="size-4" /></button>
      </div>
    </aside>

    <div class="min-w-0 flex-1 lg:py-3 lg:pr-3">
     <div class="min-h-screen bg-[#f8f9fa] lg:min-h-[calc(100vh-1.5rem)] lg:rounded-[24px]">
      <!-- 위쪽 띠: 좁은 화면에서는 메뉴 버튼, 오른쪽에는 알림 -->
      <header class="sticky top-0 z-30 border-b border-border bg-white/90 backdrop-blur-md lg:static lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none">
        <div class="flex h-14 items-center gap-3 px-4 lg:justify-end lg:px-6">
          <button class="grid size-9 place-items-center rounded-lg text-[#4a505c] hover:bg-muted lg:hidden" aria-label="메뉴 열기" @click="navOpen = true"><Menu class="size-5" /></button>
          <RouterLink to="/" class="flex items-center lg:hidden"><BrandMark /></RouterLink>
          <div class="ml-auto flex shrink-0 items-center gap-2 lg:ml-0 lg:gap-3">
            <RouterLink
              to="/m"
              class="flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#04050c] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#151828] md:hidden"
              title="모바일 AI 채팅 화면으로 이동"
            >
              <Sparkles class="size-3.5 text-cyan-300" />
              <span>AI 채팅</span>
            </RouterLink>
            <NotificationBell v-if="isQuality && !NOT_READY.has('alerts')" />
          </div>
        </div>
        <div v-if="!aiState.available" class="border-t border-amber-200 bg-amber-50">
          <div class="flex items-center gap-2 px-4 py-2 text-xs text-amber-800 lg:px-6">
            <AlertTriangle class="size-3.5" />
            <b>AI 일시 불가</b> — AI 요약과 보고서 생성이 잠시 중단되었습니다. RMA 조회, 검색, 대시보드 집계는 정상 동작합니다. (60초마다 자동 재확인)
          </div>
        </div>
      </header>
      <!-- 업무 화면. 에이전트는 오른쪽 아래 플로팅 팝업이라 본문 폭을 줄이지 않는다 -->
      <main class="px-4 pb-5 pt-2 lg:px-6 lg:pb-7">
        <slot />
      </main>
      <footer class="flex flex-wrap justify-between gap-2 px-4 pb-8 text-[12px] text-[#6f7684] lg:px-6">
        <span>© 2026 E!ffect. RMA Intelligence Workspace.</span>
      </footer>
     </div>
    </div>
    <AgentPanel v-if="!NOT_READY.has('chat')" />
  </div>
</template>
