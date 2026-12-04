<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import MBriefing from '@/components/mobile/MBriefing.vue'
import MState from '@/components/mobile/MState.vue'
import { api } from '@/lib/api'
import { useLoad } from '@/lib/useLoad'
import { auth } from '@/lib/state'

// 홈: 지금 할 일 → 최근 현황(MBriefing). 숫자는 모두 서버 응답 그대로이고 없는 값은 만들지 않는다
const router = useRouter()
const isCs = computed(() => auth.user?.role === 'CS')

// 할 일: 항목마다 따로 불러와 하나가 실패해도 나머지는 보인다. 실패는 '확인 불가'
const count = (path, query) => api(path, { query }).then((r) => r.total ?? r.items?.length ?? 0).catch(() => null)
const todo = useLoad(async () => {
  const list = isCs.value
    ? [
        { label: '회신 전 접수', to: '/m/search?status=OPEN', n: count('/rmas', { status: 'OPEN', page: 1, size: 1 }) },
        { label: '5일 이상 미종료', to: '/m/alerts', n: count('/rmas', { overDays: 5, page: 1, size: 1 }) },
        { label: '1차 회신 완료·처리 대기', to: '/m/search?status=RESPONDED', n: count('/rmas', { status: 'RESPONDED', page: 1, size: 1 }) },
      ]
    : [
        { label: 'L3 원인 판정 대기', to: '/m/approvals', n: count('/approvals', { status: 'WAITING', level: 'L3', page: 1, size: 1 }) },
        { label: 'L1·L2 확인 대기', to: '/m/approvals?level=L1_L2', n: count('/approvals', { status: 'WAITING', level: 'L1_L2', page: 1, size: 1 }) },
        { label: '임시 QA 판정 확인', to: '/m/approvals?level=TRIAGE', n: count('/triage-reviews', { page: 1, size: 1 }) },
        { label: '안 읽은 알림', to: '/m/alerts', n: api('/alerts', { query: { limit: 1 } }).then((r) => r.unread ?? 0).catch(() => null) },
      ]
  const values = await Promise.all(list.map((x) => x.n))
  return list.map((x, i) => ({ ...x, n: values[i] }))
})
const card = 'rounded-2xl border border-white/12 bg-[#0b0f1f]'
</script>

<template>
  <div class="mx-auto max-w-xl space-y-5 p-4">
    <section>
      <h2 class="mb-2 text-[13px] font-semibold text-[#b9becf]">지금 확인할 일</h2>
      <MState :loading="todo.loading.value" :error="todo.error.value" @retry="todo.reload">
        <div :class="card" class="divide-y divide-white/10">
          <button v-for="t in todo.data.value" :key="t.label" class="flex min-h-13 w-full items-center gap-3 px-4 py-3 text-left active:bg-white/10" @click="router.push(t.to)">
            <span class="flex-1 text-[14px]">{{ t.label }}</span>
            <b class="text-[18px] tabular" :class="t.n ? 'text-white' : 'text-[#8d93a8]'">{{ t.n == null ? '확인 불가' : t.n.toLocaleString() }}</b>
            <ChevronRight class="size-4 text-[#8d93a8]" />
          </button>
        </div>
      </MState>
    </section>

    <MBriefing />
  </div>
</template>
