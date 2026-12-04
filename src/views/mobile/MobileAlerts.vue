<script setup>
import { computed, inject, ref } from 'vue'
import { Star } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import MRmaCard from '@/components/mobile/MRmaCard.vue'
import MState from '@/components/mobile/MState.vue'
import { alertLabel } from '@/lib/alertLabel'
import { api, timeAgo } from '@/lib/api'
import { ALERT_TONE } from '@/lib/badges'
import { useLoad } from '@/lib/useLoad'
import { auth, toast } from '@/lib/state'

// 긴급: 품질관리자는 알림, 고객대응관리자는 오래 끌고 있는 접수 (알림 API는 품질관리자 전용)
const isCs = computed(() => auth.user?.role === 'CS')
const refreshUnread = inject('refreshUnread', () => {})
const filter = ref('all')

const feed = useLoad(() =>
  isCs.value
    ? api('/rmas', { query: { overDays: 5, sort: 'opened_at:asc', page: 1, size: 30 } })
    : api('/alerts', { query: { limit: 50 } }),
)
const items = computed(() => {
  const list = feed.data.value?.items || []
  return !isCs.value && filter.value === 'unread' ? list.filter((a) => !a.read) : list
})

const open = ref(null)
async function toggle(a) {
  open.value = open.value === a.id ? null : a.id
  if (a.read) return
  try {
    await api(`/alerts/${a.id}/read`, { method: 'POST' })
    a.read = true
    refreshUnread()
  } catch (e) {
    toast({ title: e.message, tone: 'red' })
  }
}
async function star(a) {
  try {
    await api(`/alerts/${a.id}/star`, { method: 'POST', body: { starred: !a.starred } })
    a.starred = !a.starred
  } catch (e) {
    toast({ title: e.message, tone: 'red' })
  }
}
const target = (a) =>
  a.rma_id ? { to: `/m/rma/${a.rma_id}`, label: `${a.rma_id} 요약 보기` }
  : a.pattern_id ? { to: `/m/patterns?patternId=${a.pattern_id}`, label: '패턴 보기' }
  : a.recur_id ? { to: `/m/actions?id=${a.recur_id}`, label: '대책 보기' }
  : null
</script>

<template>
  <div class="mx-auto max-w-xl space-y-3 p-4">
    <p v-if="isCs" class="text-[12.5px] text-[#b9becf]">접수한 지 5일 이상 지났는데 종료되지 않은 건입니다. 오래된 순서입니다.</p>
    <div v-else class="grid grid-cols-2 gap-1 rounded-full border border-white/14 bg-white/[0.06] p-1">
      <button v-for="f in [['all', '전체'], ['unread', '안 읽음']]" :key="f[0]" class="min-h-10 rounded-full text-[13px]" :class="filter === f[0] ? 'bg-white font-semibold text-[#1c1d22]' : 'text-[#b9becf]'" :aria-pressed="filter === f[0]" @click="filter = f[0]">{{ f[1] }}</button>
    </div>

    <MState :loading="feed.loading.value" :error="feed.error.value" :empty="!items.length" :empty-text="isCs ? '5일 이상 미종료 건이 없습니다' : '알림이 없습니다'" @retry="feed.reload">
      <div v-if="isCs" class="space-y-2.5">
        <MRmaCard v-for="r in items" :key="r.rma_id" :item="r" />
        <p v-if="feed.data.value.total > items.length" class="text-center text-[12px] text-[#9ba1b5]">전체 {{ feed.data.value.total.toLocaleString() }}건 중 {{ items.length }}건</p>
      </div>
      <ul v-else class="space-y-2.5">
        <li v-for="a in items" :key="a.id" class="rounded-2xl border bg-[#0b0f1f]" :class="a.read ? 'border-white/12' : 'border-[#ea002c]/50'">
          <div class="flex items-start">
            <button class="min-w-0 flex-1 p-3.5 text-left" :aria-expanded="open === a.id" @click="toggle(a)">
              <div class="flex items-center gap-1.5">
                <span v-if="!a.read" class="size-2 shrink-0 rounded-full bg-[#ea002c]" aria-label="안 읽음" />
                <Badge :tone="ALERT_TONE[a.type] || 'gray'">{{ a.type }}</Badge>
                <span class="text-[11.5px] text-[#9ba1b5]">{{ timeAgo(a.created_at) }}</span>
              </div>
              <p class="mt-1.5 text-[14px] font-semibold">{{ alertLabel(a.target_label) }}</p>
              <p class="mt-1 text-[13px] leading-relaxed text-[#d7dce9]">{{ a.reason }}</p>
            </button>
            <button class="grid size-11 shrink-0 place-items-center" :class="a.starred ? 'text-amber-300' : 'text-[#8d93a8]'" :aria-label="a.starred ? '즐겨찾기 해제' : '즐겨찾기'" @click="star(a)"><Star class="size-4" :fill="a.starred ? 'currentColor' : 'none'" /></button>
          </div>
          <div v-if="open === a.id" class="space-y-2.5 border-t border-white/10 p-3.5">
            <p v-if="a.check_items" class="text-[12.5px] leading-relaxed text-[#b9becf]"><b class="text-white">먼저 확인:</b> {{ a.check_items }}</p>
            <RouterLink v-if="target(a)" :to="target(a).to" class="flex min-h-11 items-center justify-center rounded-full bg-white text-[13px] font-semibold text-[#1c1d22]">{{ target(a).label }}</RouterLink>
            <RouterLink v-if="a.rma_id || a.pattern_id" :to="{ path: '/m/assistant', query: a.rma_id ? { rmaId: a.rma_id } : { patternId: a.pattern_id } }" class="flex min-h-11 items-center justify-center rounded-full border border-white/18 text-[13px]">AI에게 질문하기</RouterLink>
          </div>
        </li>
      </ul>
    </MState>
  </div>
</template>
