<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Badge from '@/components/ui/Badge.vue'
import MState from '@/components/mobile/MState.vue'
import { api, fmtDate } from '@/lib/api'
import { useLoad } from '@/lib/useLoad'
import { LEVEL_TONE } from '@/lib/caseLabels'

// 판정 대기 목록(조회 전용). 승인·반려는 PC에서 한다
const route = useRoute()
const router = useRouter()
const TABS = [['L3', 'L3 승인 대기'], ['L1_L2', 'L1·L2 확인'], ['TRIAGE', '임시 QA 판정']]
const level = computed(() => (TABS.some((t) => t[0] === route.query.level) ? route.query.level : 'L3'))
const view = useLoad(async () => {
  if (level.value === 'TRIAGE') return { triage: await api('/triage-reviews', { query: { page: 1, size: 50 } }) }
  return { waiting: await api('/approvals', { query: { status: 'WAITING', level: level.value, page: 1, size: 50 } }) }
}, level)
const waiting = computed(() => view.data.value?.waiting?.items || [])
const triage = computed(() => view.data.value?.triage?.items || [])
</script>

<template>
  <div class="mx-auto max-w-xl space-y-3 p-4">
    <div class="grid grid-cols-3 gap-1 rounded-full border border-white/14 bg-white/[0.06] p-1">
      <button v-for="l in TABS" :key="l[0]" class="min-h-10 rounded-full text-[13px]" :class="level === l[0] ? 'bg-white font-semibold text-[#1c1d22]' : 'text-[#b9becf]'" :aria-pressed="level === l[0]" @click="router.replace({ query: { level: l[0] } })">{{ l[1] }}</button>
    </div>
    <p class="text-[12px] text-[#9ba1b5]">{{ level === 'TRIAGE' ? '접수 때 AI가 임시로 정한 분류·등급을 확인할 건입니다.' : '' }} 휴대폰에서는 내용을 확인합니다. 승인·반려는 PC에서 해 주세요.</p>
    <MState :loading="view.loading.value" :error="view.error.value" :empty="!waiting.length && !triage.length" :empty-text="level === 'TRIAGE' ? '확인할 임시 QA 판정이 없습니다' : '판정을 기다리는 건이 없습니다'" @retry="view.reload">
      <div class="space-y-2.5">
        <RouterLink v-for="a in waiting" :key="a.analysis_id" :to="`/m/rma/${a.rma_id}`" class="block rounded-2xl border border-white/12 bg-[#0b0f1f] p-3.5 active:bg-white/10">
          <div class="flex items-center gap-1.5"><b class="text-[15px] tabular">{{ a.rma_id }}</b><Badge :tone="LEVEL_TONE[a.analysis_level]">{{ a.analysis_level }}</Badge><span class="ml-auto text-[11.5px] text-[#9ba1b5]">{{ fmtDate(a.requested_at) }}</span></div>
          <p class="mt-1.5 text-[13.5px]">1순위 원인 후보: {{ a.top_cause_name || '없음' }}</p>
          <p class="mt-0.5 text-[12px] text-[#b9becf]">{{ a.customer_name }} · {{ a.reported_part_no }}</p>
          <p v-if="a.approval_reasons?.length" class="mt-1 text-[12px] text-amber-200">{{ a.approval_reasons.join(', ') }}</p>
        </RouterLink>
        <template v-if="triage.length">
          <p class="text-[12px] text-[#9ba1b5]">{{ view.data.value.triage.total }}건</p>
          <RouterLink v-for="t in triage" :key="t.rma_id" :to="`/m/rma/${t.rma_id}`" class="block rounded-2xl border border-amber-300/30 bg-[#0b0f1f] p-3.5">
            <div class="flex items-center gap-1.5"><b class="text-[15px] tabular">{{ t.rma_id }}</b><Badge v-if="t.proposal?.analysis_level" tone="yellow">임시 {{ t.proposal.analysis_level }}</Badge></div>
            <p class="mt-1 text-[12px] text-[#b9becf]">{{ t.customer_name }} · {{ t.reported_part_no }} · {{ t.minor_name || '증상 미분류' }}</p>
          </RouterLink>
        </template>
      </div>
    </MState>
  </div>
</template>
