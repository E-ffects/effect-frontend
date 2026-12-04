<script setup>
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, Bot, ChevronLeft, Home, Menu, Search, X } from 'lucide-vue-next'
import { api } from '@/lib/api'
import { useMeta } from '@/lib/meta'
import { auth, clearSession } from '@/lib/state'
import { resetMobileChat } from '@/lib/mobileChat'

// 모바일 뼈대: 머리말 + 화면 + 하단 탭(홈·긴급·조회·어시스턴트). 나머지 메뉴는 머리말의 더보기
const route = useRoute()
const router = useRouter()
useMeta() // 데이터 기준일(/meta)
const isCs = computed(() => auth.user?.role === 'CS')
const TABS = [
  { to: '/m', label: '홈', icon: Home },
  { to: '/m/alerts', label: '긴급', icon: Bell },
  { to: '/m/search', label: '조회', icon: Search },
  { to: '/m/assistant', label: '어시스턴트', icon: Bot },
]
const isTab = computed(() => TABS.some((t) => t.to === route.path))

// 안 읽은 알림 수 (알림 API는 품질관리자 전용). 화면이 보일 때 1분마다 다시 확인한다
const unread = ref(0)
async function checkAlerts() {
  if (isCs.value || !auth.token || document.hidden) return
  try {
    unread.value = (await api('/alerts', { query: { limit: 1 } }))?.unread || 0
  } catch {
    /* 배지만 갱신하지 못한다. 목록 화면에서 오류를 보여 준다 */
  }
}
provide('refreshUnread', checkAlerts)
let timer = null
onMounted(() => {
  checkAlerts()
  timer = setInterval(checkAlerts, 60000)
  document.addEventListener('visibilitychange', checkAlerts)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', checkAlerts)
  document.removeEventListener('keydown', onKey)
})

const menuOpen = ref(false)
watch(() => route.fullPath, () => (menuOpen.value = false))
const onKey = (e) => e.key === 'Escape' && (menuOpen.value = false)
const back = () => (window.history.state?.back ? router.back() : router.push('/m'))

async function logout() {
  await api('/auth/logout', { method: 'POST' }).catch(() => {})
  clearSession()
  resetMobileChat()
  router.push('/login')
}
</script>

<template>
  <div class="fixed inset-0 flex h-[100dvh] flex-col overflow-hidden bg-[#04050c] text-[#eef0f6]">
    <header class="flex shrink-0 items-center gap-2 border-b border-white/10 px-3 pb-2 pt-[max(0.625rem,env(safe-area-inset-top))]">
      <button v-if="!isTab" class="grid size-11 place-items-center rounded-full active:bg-white/10" aria-label="뒤로" @click="back"><ChevronLeft class="size-5" /></button>
      <h1 class="min-w-0 flex-1 truncate pl-1 text-[17px] font-semibold">{{ route.meta.title }}</h1>
      <span class="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] text-[#d7dce9]">{{ isCs ? '고객대응관리자' : '품질관리자' }}</span>
      <button class="grid size-11 place-items-center rounded-full active:bg-white/10" aria-label="더보기" @click="menuOpen = true"><Menu class="size-5" /></button>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]">
      <p v-if="route.query.pc" role="status" class="mx-4 mt-3 rounded-xl border border-amber-300/30 bg-amber-400/10 px-3 py-2.5 text-[12.5px] text-amber-100">
        요청한 화면({{ route.query.pc }})은 PC에서 이용해 주세요.
      </p>
      <RouterView :key="route.path" />
    </div>

    <nav class="grid shrink-0 grid-cols-4 border-t border-white/10 bg-[#080a16] pb-[env(safe-area-inset-bottom)]" aria-label="주요 메뉴">
      <RouterLink
        v-for="t in TABS" :key="t.to" :to="t.to"
        class="relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]"
        :class="route.path === t.to ? 'font-semibold text-white' : 'text-[#8d93a8]'"
        :aria-current="route.path === t.to ? 'page' : undefined"
      >
        <component :is="t.icon" class="size-5" />{{ t.label }}
        <span v-if="t.to === '/m/alerts' && unread" class="absolute right-[22%] top-1.5 min-w-4 rounded-full bg-[#ea002c] px-1 text-center text-[10px] font-bold leading-4 text-white" :aria-label="`안 읽은 알림 ${unread}건`">{{ unread > 99 ? '99+' : unread }}</span>
      </RouterLink>
    </nav>

    <div v-if="menuOpen" class="absolute inset-0 z-40 flex items-end bg-black/65" @click.self="menuOpen = false">
      <div role="dialog" aria-modal="true" aria-label="더보기" class="w-full rounded-t-[22px] border-t border-white/14 bg-[#0b0f1f] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div class="flex items-center justify-between">
          <p class="text-[14px] font-semibold">{{ auth.user?.name || '담당자' }}</p>
          <button class="grid size-11 place-items-center" aria-label="닫기" @click="menuOpen = false"><X class="size-5" /></button>
        </div>
        <div v-if="!isCs" class="grid grid-cols-2 gap-2">
          <RouterLink v-for="m in [['/m/approvals', '원인 판정'], ['/m/patterns', '불량 패턴'], ['/m/actions', '재발·대책'], ['/m/reports', 'AI 보고서']]" :key="m[0]" :to="m[0]" class="flex min-h-12 items-center justify-center rounded-xl border border-white/12 bg-white/[0.06] text-[13.5px]">{{ m[1] }}</RouterLink>
        </div>
        <p v-else class="text-[12.5px] text-[#b9becf]">반품 접수와 회신 작성은 PC에서 이용해 주세요.</p>
        <button class="mt-3 min-h-12 w-full rounded-xl border border-white/12 text-[13.5px] text-[#d7dce9]" @click="logout">로그아웃</button>
      </div>
    </div>
  </div>
</template>
