<script setup>
import { computed } from 'vue'
import { ChevronRight } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import { fmtDate } from '@/lib/api'
import { ANALYSIS_STATE, CS_STATUS, INTAKE_STATE, LEVEL_TONE, pick } from '@/lib/caseLabels'

// GET /api/rmas 항목 한 줄. 누르면 RMA 요약으로 간다 (공유·질문은 요약 화면 하단 버튼)
// 상태는 고객 처리 상태 + (접수 처리·분석이 끝나지 않았으면) 그 상태
const props = defineProps({ item: { type: Object, required: true } })
const extra = computed(() => {
  const r = props.item
  if (r.intake_state && r.intake_state !== 'ACCEPTED') return pick(INTAKE_STATE, r.intake_state)
  if (r.analysis_state && r.analysis_state !== 'SUCCEEDED') return pick(ANALYSIS_STATE, r.analysis_state)
  return null
})
</script>

<template>
  <RouterLink :to="`/m/rma/${item.rma_id}`" class="flex min-h-16 items-center gap-3 rounded-2xl border border-white/12 bg-[#0b0f1f] p-3.5 active:bg-white/10">
    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center gap-1.5">
        <b class="text-[15px] text-white tabular">{{ item.rma_id }}</b>
        <Badge v-if="item.analysis_level" :tone="LEVEL_TONE[item.analysis_level]">{{ item.analysis_level }}</Badge>
        <Badge :tone="pick(CS_STATUS, item.cs_status).tone">{{ pick(CS_STATUS, item.cs_status).label }}</Badge>
        <Badge v-if="extra" :tone="extra.tone">{{ extra.label }}</Badge>
      </div>
      <p class="mt-1 truncate text-[13px] text-[#d7dce9]">{{ item.reported_part_no }} · {{ item.minor_name || '증상 미분류' }}</p>
      <p class="mt-0.5 truncate text-[12px] text-[#9ba1b5]">{{ item.customer_name }} · {{ fmtDate(item.opened_at) }} 접수</p>
    </div>
    <ChevronRight class="size-4 shrink-0 text-[#9ba1b5]" />
  </RouterLink>
</template>
