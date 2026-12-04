<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Bot, Copy, Share2 } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import MState from '@/components/mobile/MState.vue'
import MobileHandoffSheet from '@/components/MobileHandoffSheet.vue'
import { api, fmtDate } from '@/lib/api'
import { useLoad } from '@/lib/useLoad'
import { auth, toast } from '@/lib/state'
import { ANALYSIS_STATE, APPROVAL, CS_STATUS, INTAKE_STATE, LEVEL_TONE, RECURRENCE, pick } from '@/lib/caseLabels'

// RMA 한 건을 한 화면에: 상태 → 증상·판정 → 원인 후보(품질관리자) → 현장 정보 → 공유·질문
const route = useRoute()
const id = computed(() => String(route.params.rmaId))
const quality = computed(() => auth.user?.role === 'QUALITY')

const view = useLoad(async () => {
  const [rma, analysis] = await Promise.all([
    api(`/rmas/${id.value}`),
    api(`/rmas/${id.value}/analysis`).catch((e) => ({ failed: e.message })),
  ])
  return { rma, analysis }
})
const rma = computed(() => view.data.value?.rma)
const analysis = computed(() => view.data.value?.analysis)
const result = computed(() => analysis.value?.result || {})
const symptom = computed(() => rma.value?.symptom?.minor_name || result.value.classification?.minor_name || '')
const level = computed(() => rma.value?.triage?.analysis_level)
const adopted = computed(() => analysis.value?.cause_decision?.adopted_cause_code)
const causes = computed(() => {
  if (!quality.value) return []
  const list = result.value.cause_candidates || []
  const chosen = list.find((c) => c.cause_code === adopted.value)
  return chosen ? [chosen, ...list.filter((c) => c !== chosen)].slice(0, 3) : list.slice(0, 3)
})
const lot = computed(() => rma.value?.reported_lot_no || result.value.trace_summary?.lot_id || '')

// 접수 처리·분석이 진행 중이면 3초마다 다시 확인한다
const busy = computed(() => rma.value?.intake_state === 'PROCESSING' || ['QUEUED', 'RUNNING'].includes(analysis.value?.analysis_state))
let timer = null
watch(() => view.data.value, () => {
  clearTimeout(timer)
  if (busy.value) timer = setTimeout(refresh, 3000)
})
async function refresh() {
  try {
    const [r, a] = await Promise.all([api(`/rmas/${id.value}`), api(`/rmas/${id.value}/analysis`)])
    view.data.value = { rma: r, analysis: a }
  } catch {
    timer = setTimeout(refresh, 5000)
  }
}
onBeforeUnmount(() => clearTimeout(timer))

const headline = computed(() => {
  const r = rma.value
  if (!r) return ''
  if (r.intake_state === 'PROCESSING') return '증상 분류·QA 판정 중입니다'
  if (r.intake_state && r.intake_state !== 'ACCEPTED') return pick(INTAKE_STATE, r.intake_state).label
  if (r.cs_status === 'CLOSED') return '처리가 끝난 접수입니다'
  if (quality.value && r.approval_status === 'WAITING') return '원인 판정을 기다리고 있습니다'
  if (['APPROVED', 'CONFIRMED'].includes(r.approval_status)) return '원인 판정이 끝났습니다'
  if (r.follow_up_draft_available) return '2차 회신을 작성할 수 있습니다'
  return `분석: ${pick(ANALYSIS_STATE, analysis.value?.analysis_state || r.analysis_state).label}`
})

// 현장에서 옮겨 적는 값: 누르면 복사
const facts = computed(() => {
  const r = rma.value
  if (!r) return []
  const item = r.items?.[0]
  return [
    ['제품 P/N', r.reported_part_no, true],
    ['Lot', lot.value || '미기재', !!lot.value],
    ['Date code', r.reported_date_code || '미기재', !!r.reported_date_code],
    ['불량 / 투입', item ? `${item.claimed_defect_qty?.toLocaleString()} / ${item.input_qty?.toLocaleString()}` : '—'],
    ['발생 · 접수', `${fmtDate(r.occurred_at)} · ${fmtDate(r.opened_at)}`],
  ]
})
async function copy(v) {
  try {
    await navigator.clipboard.writeText(v)
    toast({ title: `${v} 복사` })
  } catch {
    toast({ title: '복사하지 못했습니다. 길게 눌러 선택하세요', tone: 'red' })
  }
}

const shareOpen = ref(false)
const shareItem = computed(() => rma.value && {
  kind: 'rma', id: id.value, partNo: rma.value.reported_part_no, defectType: symptom.value, customerName: rma.value.customer?.customer_name,
  summary: [headline.value, causes.value[0] && `${adopted.value === causes.value[0].cause_code ? '채택 원인' : '1순위 원인 후보'} ${causes.value[0].cause_name}`, lot.value && `Lot ${lot.value}`].filter(Boolean).join(' · '),
})
const card = 'rounded-2xl border border-white/12 bg-[#0b0f1f] p-4'
</script>

<template>
  <div class="mx-auto max-w-xl space-y-3 p-4">
    <MState :loading="view.loading.value" :error="view.error.value" @retry="view.reload">
      <template v-if="rma">
        <section :class="card">
          <div class="flex flex-wrap items-center gap-1.5">
            <b class="mr-1 text-[20px] tabular">{{ rma.rma_id }}</b>
            <Badge v-if="level" :tone="LEVEL_TONE[level]">{{ level }}</Badge>
            <Badge :tone="pick(CS_STATUS, rma.cs_status).tone">{{ pick(CS_STATUS, rma.cs_status).label }}</Badge>
            <Badge v-if="quality && rma.approval_status" :tone="pick(APPROVAL, rma.approval_status).tone">원인 {{ pick(APPROVAL, rma.approval_status).label }}</Badge>
          </div>
          <p class="mt-2 text-[16px] font-semibold" role="status">{{ headline }}</p>
          <p class="mt-1 text-[13px] text-[#b9becf]">{{ rma.customer?.customer_name }} · {{ symptom || '증상 미분류' }}</p>
        </section>

        <section v-if="quality" :class="card">
          <h2 class="text-[14px] font-semibold">원인 후보</h2>
          <p v-if="analysis?.failed" class="mt-2 text-[13px] text-red-200">분석 결과를 불러오지 못했습니다. {{ analysis.failed }}</p>
          <p v-else-if="!causes.length" class="mt-2 text-[13px] text-[#b9becf]">아직 분석 결과가 없습니다.</p>
          <ol v-else class="mt-2 space-y-3">
            <li v-for="(c, i) in causes" :key="c.cause_code" class="border-t border-white/10 pt-3 first:border-0 first:pt-0">
              <p class="flex flex-wrap items-center gap-1.5 text-[14px]">
                <b>{{ i + 1 }}. {{ c.cause_name }}</b>
                <Badge v-if="adopted === c.cause_code" tone="green">채택</Badge>
              </p>
              <p class="mt-0.5 text-[12px] text-[#b9becf]">{{ [c.process_name, c.equipment_id].filter(Boolean).join(' · ') || '공정·설비 특정 없음' }}<template v-if="c.score != null"> · 점수 {{ c.score.toFixed(2) }}</template></p>
              <details :open="i === 0" class="mt-1.5">
                <summary class="min-h-9 cursor-pointer py-2 text-[12.5px] text-cyan-200">근거 {{ c.evidence?.length || 0 }}건<template v-if="(c.evidence?.length || 0) > 3"> 중 3건</template></summary>
                <ul class="space-y-1.5 text-[12.5px] leading-relaxed text-[#d7dce9]">
                  <li v-for="(e, n) in (c.evidence || []).slice(0, 3)" :key="n">• {{ e.summary }}</li>
                </ul>
              </details>
            </li>
          </ol>
        </section>

        <section :class="card">
          <h2 class="text-[14px] font-semibold">현장 정보</h2>
          <dl class="mt-2 divide-y divide-white/10">
            <div v-for="[k, v, canCopy] in facts" :key="k" class="flex min-h-11 items-center gap-3 py-1.5">
              <dt class="w-24 shrink-0 text-[12px] text-[#b9becf]">{{ k }}</dt>
              <dd class="min-w-0 flex-1 break-all text-[14px] tabular">{{ v }}</dd>
              <button v-if="canCopy" class="grid size-11 shrink-0 place-items-center rounded-full active:bg-white/10" :aria-label="`${k} 복사`" @click="copy(v)"><Copy class="size-4 text-[#b9becf]" /></button>
            </div>
          </dl>
          <template v-if="quality && (result.recurrence_check || result.candidate_lots)">
            <p v-if="result.recurrence_check" class="mt-2 text-[12.5px] leading-relaxed text-[#d7dce9]"><Badge :tone="pick(RECURRENCE, result.recurrence_check.status).tone">재발 {{ pick(RECURRENCE, result.recurrence_check.status).label }}</Badge> {{ result.recurrence_check.reason }}</p>
            <p v-if="result.candidate_lots?.total" class="mt-2 text-[12.5px] text-[#d7dce9]">영향 후보 Lot {{ result.candidate_lots.total }}개: {{ result.candidate_lots.items.slice(0, 3).map((l) => l.lot_id).join(', ') }}<template v-if="result.candidate_lots.total > 3"> 외</template></p>
          </template>
        </section>

        <details v-if="rma.raw_text" :class="card">
          <summary class="cursor-pointer text-[14px] font-semibold">고객 원문</summary>
          <p class="mt-2 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#d7dce9]">{{ rma.raw_text }}</p>
        </details>

        <div class="sticky bottom-0 -mx-4 -mb-4 grid grid-cols-2 gap-2 border-t border-white/10 bg-[#04050c] px-4 py-3">
          <button class="flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-[#0b0f1f] text-[14px]" @click="shareOpen = true"><Share2 class="size-4" />부서 공유</button>
          <RouterLink :to="{ path: '/m/assistant', query: { rmaId: id } }" class="flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-white text-[14px] font-semibold text-[#1c1d22]"><Bot class="size-4" />이 건 질문하기</RouterLink>
        </div>
        <MobileHandoffSheet :open="shareOpen" :item="shareItem" @close="shareOpen = false" />
      </template>
    </MState>
  </div>
</template>
