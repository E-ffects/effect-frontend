<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowUpRight } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { api, fmtDate } from '@/lib/api'
import { ACTION_CATEGORY } from '@/lib/actionLabels'
import { CS_STATUS, pick } from '@/lib/caseLabels'

// 유사 사례 한 건을 요약한 팝업. 목록에 이미 있는 값(원인·설비·유사도·원문 발췌)에
// 접수 상세(GET /api/rmas/{id})의 고객사·제품·증상·처리 상태를 더해 보여 준다. 상세를 못 불러와도 목록 값은 보인다
const open = defineModel('open', { type: Boolean, default: false })
const props = defineProps({ similar: Object })
const router = useRouter()

const detail = ref(null)
const failed = ref(false)
watch(
  () => [open.value, props.similar?.rma_id],
  async ([isOpen, id]) => {
    if (!isOpen || !id) return
    detail.value = null
    failed.value = false
    try {
      const res = await api(`/rmas/${id}`)
      if (props.similar?.rma_id === id) detail.value = res
    } catch {
      failed.value = true
    }
  },
)

const s = computed(() => props.similar || {})
const rows = computed(() => {
  const d = detail.value
  return [
    ['고객사', d?.customer?.customer_name],
    ['제품', d?.reported_part_no],
    ['증상', d?.symptom?.minor_name ? `${d.symptom.major_name} › ${d.symptom.minor_name}` : null],
    ['접수일', fmtDate(s.value.opened_at || d?.opened_at)],
    ['원인', [s.value.cause_code, s.value.equipment_id].filter(Boolean).join(' · ')],
    ['처리 상태', d?.cs_status ? pick(CS_STATUS, d.cs_status).label : null],
    ['처리 소요일', s.value.days_to_resolve != null ? `${s.value.days_to_resolve}일` : null],
  ].filter(([, v]) => v)
})

function openCase() {
  open.value = false
  router.push(`/rmas/${s.value.rma_id}/case`)
}
</script>

<template>
  <Dialog v-model:open="open" :title="`${s.rma_id} 요약`" description="분석 시점 이전에 확정된 같은 증상의 과거 사례입니다" width="max-w-md">
    <div class="flex flex-wrap items-center gap-2">
      <Badge :tone="s.certainty === 'CONFIRMED' ? 'green' : 'blue'">{{ s.certainty === 'CONFIRMED' ? '확정 원인' : '추정 원인' }}</Badge>
      <span v-if="s.similarity != null" class="text-sm font-semibold tabular">유사도 {{ s.similarity.toFixed(2) }}</span>
    </div>
    <dl class="mt-4 grid grid-cols-[84px_1fr] gap-x-3 gap-y-2 text-sm">
      <template v-for="[k, v] in rows" :key="k"><dt class="text-muted-foreground">{{ k }}</dt><dd class="min-w-0 break-words font-medium tabular">{{ v }}</dd></template>
    </dl>
    <p v-if="!detail && !failed" class="mt-3 text-xs text-muted-foreground">접수 정보를 불러오는 중입니다</p>
    <p v-else-if="failed" class="mt-3 text-xs text-muted-foreground">접수 상세를 불러오지 못해 목록에 있는 정보만 보여 드립니다</p>
    <div v-if="s.corrective_actions?.length || s.past_action" class="mt-4 rounded-lg border bg-muted/30 p-3">
      <p class="text-xs font-semibold text-muted-foreground">과거 조치</p>
      <ul v-if="s.corrective_actions?.length" class="mt-2 space-y-2">
        <li v-for="(ca, idx) in s.corrective_actions" :key="idx" class="text-sm leading-snug">
          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge v-if="ca.category" tone="gray">{{ ACTION_CATEGORY[ca.category] || ca.category }}</Badge>
            <span v-if="ca.implemented_at" class="text-muted-foreground tabular">시행일 {{ fmtDate(ca.implemented_at) }}</span>
          </div>
          <p class="mt-1 text-foreground">{{ ca.description }}</p>
        </li>
      </ul>
      <p v-else class="mt-1 text-sm leading-relaxed">{{ s.past_action }}</p>
    </div>
    <div v-if="s.snippet" class="mt-4 rounded-lg bg-muted/60 p-3">
      <p class="text-xs font-semibold text-muted-foreground">고객 원문 발췌</p>
      <p class="mt-1 text-sm leading-relaxed">{{ s.snippet }}</p>
    </div>
    <template #footer>
      <Button variant="outline" @click="open = false">닫기</Button>
      <Button @click="openCase">사례 상세 열기<ArrowUpRight class="size-4" /></Button>
    </template>
  </Dialog>
</template>
