<script setup>
import { computed } from 'vue'
import { Sparkles } from 'lucide-vue-next'
import MState from '@/components/mobile/MState.vue'
import MarkerText from '@/components/motion/MarkerText.vue'
import MotionStatCard from '@/components/motion/MotionStatCard.vue'
import { api, daysAgo, fmtDate, fmtWon } from '@/lib/api'
import { localToday } from '@/lib/meta'
import { useLoad } from '@/lib/useLoad'
import { auth } from '@/lib/state'

// 기간의 끝은 오늘이다 (웹 대시보드와 같다. 데이터 날짜는 오늘 기준으로 맞춰 둔다)
// 홈의 현황: 최근 30일 요약 문장 → 접수 추이(2주·30일·90일) → 30일 지표 → 먼저 볼 건. 서버 값만 쓰고 없으면 '—'
const isCs = computed(() => auth.user?.role === 'CS')
const today = localToday()
const period = (n) => ({ from: daysAgo(n - 1, today), to: today })

const brief = useLoad(async () => {
  const dash = api(isCs.value ? '/dashboard/cs' : '/dashboard/quality', { query: period(30) })
  if (!isCs.value) return { dash: await dash }
  const [d, waiting, overdue] = await Promise.all([
    dash,
    api('/rmas', { query: { status: 'OPEN', sort: 'opened_at:asc', page: 1, size: 1 } }),
    api('/rmas', { query: { overDays: 7, page: 1, size: 1 } }),
  ])
  return { dash: d, waiting, overdue }
})

const RANGES = [[14, '최근 2주'], [30, '최근 30일'], [90, '최근 90일']]
const trend = useLoad(() => Promise.all(RANGES.map(([n]) => api('/dashboard/trend', { query: period(n) }))))
const kpis = computed(() => brief.data.value?.dash.kpis || {})
const ranges = computed(() => (trend.data.value || []).map((res, i) => {
  const points = res.points || []
  const max = Math.max(1, ...points.map((p) => p.count))
  return {
    key: String(RANGES[i][0]),
    label: RANGES[i][1],
    value: points.reduce((sum, p) => sum + p.count, 0),
    // 증감률은 서버가 주는 최근 30일 품질 지표에만 있다
    delta: RANGES[i][0] === 30 && !isCs.value ? kpis.value.total_rma?.change_pct ?? null : null,
    pts: points.map((p) => 0.08 + (p.count / max) * 0.84),
  }
}))

const val = (v, unit = '') => (v == null ? '—' : `${Number(v).toLocaleString()}${unit}`)
const rate = (r) => val(r?.value, '%')
const tiles = computed(() => {
  const k = kpis.value
  if (isCs.value) {
    return [
      { label: '접수', value: val(k.received_count, '건') },
      { label: '종료', value: val(k.closed_count, '건') },
      { label: '24시간 내 첫 회신', value: rate(k.first_reply_sla_rate), note: k.first_reply_sla_rate?.den ? `${val(k.first_reply_sla_rate.num)}/${val(k.first_reply_sla_rate.den)}건` : '' },
      { label: '가정 단가 기반 추정 손실', value: fmtWon(k.estimated_loss_krw) },
    ]
  }
  return [
    { label: '총 RMA', value: val(k.total_rma?.value, '건') },
    { label: '원인 확정률', value: rate(k.cause_confirm_rate) },
    { label: '반복 불량 패턴', value: val(k.repeat_patterns?.value, '개'), note: k.repeat_patterns?.new ? `신규 ${k.repeat_patterns.new}개` : '' },
    { label: '가정 단가 기반 추정 손실', value: fmtWon(k.loss?.value) },
  ]
})
const priority = computed(() => brief.data.value?.dash.priority?.slice(0, 3) || [])
const oldest = computed(() => brief.data.value?.waiting?.items?.[0])
const card = 'rounded-2xl border border-white/12 bg-[#0b0f1f]'
const h2 = 'mb-2 text-[13px] font-semibold text-[#b9becf]'
</script>

<template>
  <section>
    <h2 :class="h2">최근 30일 {{ isCs ? 'CS' : '품질' }} 브리핑 <span class="font-normal text-[#9ba1b5]">· {{ today }} 기준</span></h2>
    <MState :loading="brief.loading.value" :error="brief.error.value" @retry="brief.reload">
      <div class="space-y-2">
        <p :class="card" class="p-4 text-[15px] leading-[1.9]">
          <Sparkles class="mr-1 inline size-3.5 text-cyan-300" />
          <template v-if="isCs">
            회신을 기다리는 접수는 <MarkerText :delay="180"><b>{{ val(brief.data.value.waiting.total, '건') }}</b></MarkerText>이며,
            7일 이상 미종료는 <MarkerText color="rgba(251, 146, 60, 0.38)" :delay="480"><b>{{ val(brief.data.value.overdue.total, '건') }}</b></MarkerText>입니다.
          </template>
          <template v-else>
            재발 의심 <MarkerText color="rgba(251, 113, 133, 0.36)" :delay="180"><b>{{ val(kpis.recurrence_suspected?.value, '건') }}</b></MarkerText>,
            반복 불량 패턴 <MarkerText color="rgba(167, 139, 250, 0.36)" :delay="480"><b>{{ val(kpis.repeat_patterns?.value, '개') }}</b></MarkerText>입니다.
          </template>
        </p>
        <div class="grid grid-cols-2 gap-2">
          <div v-for="t in tiles" :key="t.label" :class="card" class="p-3.5">
            <p class="text-[12px] leading-snug text-[#b9becf]">{{ t.label }}</p>
            <p class="mt-1 text-[20px] font-semibold tabular">{{ t.value }}</p>
            <p v-if="t.note" class="mt-0.5 text-[11px] text-[#9ba1b5]">{{ t.note }}</p>
          </div>
        </div>
      </div>
    </MState>
  </section>

  <section>
    <h2 :class="h2">접수 추이</h2>
    <MState :loading="trend.loading.value" :error="trend.error.value" @retry="trend.reload">
      <MotionStatCard :label="isCs ? 'RMA 반품 접수' : 'RMA 불량 접수'" unit="건" :accent="isCs ? '#38bdf8' : '#34d17a'" :ranges="ranges" :initial-index="1" />
    </MState>
  </section>

  <section v-if="!isCs && priority.length">
    <h2 :class="h2">품질 조치 우선순위</h2>
    <div class="space-y-2">
      <RouterLink v-for="(p, i) in priority" :key="p.investigation_id" :to="p.rma_id ? `/m/rma/${p.rma_id}` : '/m/search'" :class="card" class="block p-3.5 active:bg-white/10">
        <p class="text-[14px] font-semibold">{{ i + 1 }}. {{ p.defect_type }} · {{ p.product }}</p>
        <p class="mt-1 text-[12px] text-[#b9becf]">접수 {{ val(p.count, '건') }}<template v-if="p.score != null"> · 점수 {{ p.score }}</template><template v-if="p.rma_id"> · 대표 {{ p.rma_id }}</template></p>
      </RouterLink>
    </div>
  </section>

  <section v-if="isCs && oldest">
    <h2 :class="h2">가장 오래 회신을 기다리는 건</h2>
    <RouterLink :to="`/m/rma/${oldest.rma_id}`" :class="card" class="block p-3.5 active:bg-white/10">
      <p class="text-[14px] font-semibold">{{ oldest.customer_name }} · {{ oldest.rma_id }}</p>
      <p class="mt-1 text-[12px] text-[#b9becf]">{{ oldest.reported_part_no }} · {{ oldest.minor_name || '증상 미분류' }} · {{ fmtDate(oldest.opened_at) }} 접수</p>
    </RouterLink>
  </section>
</template>
