<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Banknote, Package, Repeat } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Dialog from '@/components/ui/Dialog.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import BarList from '@/components/charts/BarList.vue'
import DashboardHeader from '@/components/DashboardHeader.vue'
import KpiCard from '@/components/KpiCard.vue'
import KpiSection from '@/components/KpiSection.vue'
import RankList from '@/components/charts/RankList.vue'
import RiskTip from '@/components/RiskTip.vue'
import UrgencyTip from '@/components/UrgencyTip.vue'
import ScoreTip from '@/components/ScoreTip.vue'
import TrendWidget from '@/components/TrendWidget.vue'
import WidgetBoard from '@/components/WidgetBoard.vue'
import { api, fmtWon } from '@/lib/api'
import { SEVERITY_TONE, URGENCY_TONE } from '@/lib/badges'
import { deltaNum, deltaPct, deltaShort, rateCalc, tone } from '@/lib/format'
import { usePeriod } from '@/lib/meta'
import { reportLoadError } from '@/lib/state'

const router = useRouter()
const { from, to, apply } = usePeriod(30)
const data = ref(null)
const editing = ref(false)
const lossModalOpen = ref(false)

const titles = { defectTop5: '불량 유형별 발생 TOP 5', repeatRank: '반복 불량 순위', priority: '품질 조치 우선순위 TOP 5', trend: '불량 발생 추이' }

watch(
  [from, to],
  async () => {
    data.value = null
    try {
      data.value = await api('/dashboard/quality', { query: { from: from.value, to: to.value } })
    } catch (e) {
      reportLoadError(e)
    }
  },
  { immediate: true },
)

const period = () => ({ from: from.value, to: to.value })
const toList = (q = {}) => router.push({ path: '/rmas', query: { ...period(), ...q } })
const formatProduct = (r) => (r?.product_count > 1 ? `${r.product} 외 ${r.product_count - 1}개` : r?.product || '—')

const toPatterns = () => router.push({ path: '/quality/patterns', query: period() })

const cleanTitle = (t) => (t ? String(t).replace(/\s*[—–-]\s*공통점\s*추적\s*$/, '').trim() : '')
const fmtPeriodShort = (f, t) => {
  if (!f || !t) return '선택 기간'
  const [fy, fm, fd] = String(f).split('-')
  const [ty, tm, td] = String(t).split('-')
  return fy === ty ? `${fy}.${fm}.${fd}~${tm}.${td}` : `${fy}.${fm}.${fd}~${ty}.${tm}.${td}`
}

// 추정 손실 상세 모달용: 우선순위 조사별 추정 손실 내림차순
const lossBreakdown = computed(() => {
  const rows = [...(data.value?.priority || [])].sort((a, b) => (b.loss || 0) - (a.loss || 0))
  const maxLoss = Math.max(1, ...rows.map((r) => r.loss || 0))
  const topSum = rows.reduce((acc, r) => acc + (r.loss || 0), 0)
  return { rows, maxLoss, topSum }
})

function openLossItem(r) {
  lossModalOpen.value = false
  toList(r.investigation_id ? { investigation: r.investigation_id } : { product: r.product, defectType: r.defect_type })
}

// 품질 성과 KPI 3종 (xlsx 기준): 고객 반품 불량 PPM · 종결 후 6개월 재발률 · 시정조치 효과율
const ppmKpi = computed(() => {
  const p = data.value?.kpis?.return_defect_ppm
  if (!p) return null
  const val = p.value != null ? Math.round(p.value) : null
  const target = p.target_value != null ? Math.round(p.target_value) : null
  let ach = null
  if (val != null && target != null) {
    ach = val <= target ? 100 : Math.round((target / val) * 1000) / 10
  }
  return {
    value: val != null ? val.toLocaleString() : null,
    delta: ach != null ? `달성 ${ach}%` : '',
    deltaTone: ach == null ? 'muted' : ach >= 100 ? 'up-good' : ach >= 90 ? 'warn' : 'up-bad',
    note: target != null ? `목표 ${target.toLocaleString()}` : '이전 출하 대비 -10% 목표',
    calc: p.shipped_qty
      ? `${Number(p.defect_qty).toLocaleString()} ÷ ${Number(p.shipped_qty).toLocaleString()} × 100만 = ${val.toLocaleString()} PPM`
      : '해당 출하 수량이 0이라 계산하지 않았습니다',
  }
})

const sixMonthRecurrenceKpi = computed(() => {
  const r = data.value?.kpis?.six_month_recurrence_rate
  if (!r) return null
  const ach = r.value == null ? null : r.value <= 10 ? 100 : Math.round((10 / r.value) * 1000) / 10
  return {
    value: r.value,
    delta: ach != null ? `달성 ${ach}%` : '',
    deltaTone: r.value == null ? 'muted' : r.value <= 10 ? 'up-good' : r.value <= 15 ? 'warn' : 'up-bad',
    note: r.den ? `목표 10%↓ · ${r.num}/${r.den}건` : '목표 10% 이하',
    calc: rateCalc(r),
  }
})

const effectKpi = computed(() => {
  const e = data.value?.kpis?.countermeasure_effect_rate
  if (!e) return null
  const ach = e.value == null ? null : Math.min(100, Math.round((e.value / 40) * 1000) / 10)
  return {
    value: e.value,
    delta: ach != null ? `달성 ${ach}%` : '',
    deltaTone: e.value == null ? 'muted' : e.value >= 40 ? 'up-good' : e.value >= 30 ? 'warn' : 'down-bad',
    note: e.den ? `목표 40% · ${e.num}/${e.den}건` : '목표 40% 이상',
    calc: rateCalc(e),
  }
})

</script>

<template>
  <DashboardHeader
    title="품질 대시보드" tagline="데이터로 발견하고, 근거로 개선하는 품질 관리" :crumb="false"
    :from="from" :to="to" :editing="editing"
    @apply="apply" @edit="editing = true"
  />

  <!-- ⑤ KPI: 주요 현황 3 | 품질 성과 KPI 3 (3/3 균등 배치, 아래 4열 위젯과 중앙선·간격 일치) -->
  <KpiSection performance-label="품질 성과" :overview="3" :performance="3">
    <template #overview>
      <template v-if="data">
        <KpiCard label="총 RMA" :icon="Package" :value="data.kpis.total_rma.value" unit="건" :delta="deltaShort(data.kpis.total_rma.change_pct)" :delta-tone="tone(data.kpis.total_rma.change_pct)" note="직전 동기간 대비" @click="toList()" />
        <KpiCard label="반복 불량 패턴" :icon="Repeat" :value="data.kpis.repeat_patterns.value" unit="개" :delta="data.kpis.repeat_patterns.new ? `신규 ${data.kpis.repeat_patterns.new}` : ''" delta-tone="warn" note="같은 패턴 2건 이상 기준" @click="toPatterns" />
        <KpiCard label="가정 단가 기반 추정 손실" :icon="Banknote" :value="fmtWon(data.kpis.loss.value)" :delta="deltaShort(data.kpis.loss.change_pct)" :delta-tone="tone(data.kpis.loss.change_pct)" :note="`${fmtPeriodShort(from, to)} 발생분`" @click="lossModalOpen = true" />
      </template>
      <template v-else><Skeleton v-for="i in 3" :key="i" class="h-[112px] rounded-xl" /></template>
    </template>
    <template #performance>
      <template v-if="data">
        <KpiCard
          performance label="고객 반품 불량 PPM" :value="ppmKpi?.value" unit="PPM"
          :delta="ppmKpi?.delta" :delta-tone="ppmKpi?.deltaTone" :note="ppmKpi?.note" :clickable="false"
          :formula="{
            expr: '같은 고객·제품·출하 기간의 확인 불량 수량 ÷ 해당 출하 수량 × 100만',
            calc: ppmKpi?.calc,
            note: '초기 목표: 비교 가능한 이전 출하 집단 대비 10% 감소.',
          }"
        />
        <KpiCard
          performance label="종결 후 6개월 재발률" :value="sixMonthRecurrenceKpi?.value" unit="%"
          :delta="sixMonthRecurrenceKpi?.delta" :delta-tone="sixMonthRecurrenceKpi?.deltaTone" :note="sixMonthRecurrenceKpi?.note" :clickable="false"
          :formula="{
            expr: '종결 후 6개월 내 같은 원인 재발 확정 조사 ÷ 6개월 관찰 완료 종결 조사 × 100',
            calc: sixMonthRecurrenceKpi?.calc,
            note: '초기 목표: 10% 이하. 6개월 관찰이 끝난 종결 조사만 분모에 포함합니다.',
          }"
        />
        <KpiCard
          performance label="시정조치 효과율" :value="effectKpi?.value" unit="%"
          :delta="effectKpi?.delta" :delta-tone="effectKpi?.deltaTone" :note="effectKpi?.note" :clickable="false"
          :formula="{
            expr: '효과가 확인되고 재발 확정 이력이 없는 대책 ÷ 기간 내 시행한 대책 × 100',
            calc: effectKpi?.calc,
            note: '초기 목표: 40% 이상 (v6 4분기 기준선 30%에서 10%p 개선).',
          }"
        />
      </template>
      <template v-else><Skeleton v-for="i in 3" :key="i" class="h-[112px] rounded-xl" /></template>
    </template>
  </KpiSection>

  <p v-if="data && !data.kpis.total_rma.value" class="mb-4 rounded-[14px] border bg-card shadow-card px-4 py-6 text-center text-sm text-muted-foreground">선택한 기간에 등록된 RMA가 없습니다</p>

  <WidgetBoard v-model:editing="editing" dashboard="quality" :titles="titles">
    <template #defectTop5>
      <Card :title="titles.defectTop5" class="h-full">
        <Skeleton v-if="!data" class="h-48" />
        <BarList v-else :items="data.defect_top5.map((d) => ({ key: d.defect_type, label: d.defect_type, value: d.count }))" @select="(it) => toList({ defectType: it.key })" />
      </Card>
    </template>

    <template #repeatRank>
      <Card id="w-repeat" :title="titles.repeatRank" class="h-full" :padded="false">
        <template #actions>
        </template>
        <div class="h-full px-5 pb-3 pt-1">
          <Skeleton v-if="!data" class="h-48" />
          <p v-else-if="!data.repeat_rank.length" class="py-10 text-center text-sm text-muted-foreground">2건 이상 반복된 불량이 없습니다</p>
          <RankList
            v-else
            compact
            :items="data.repeat_rank.slice(0, 5).map((r) => ({ ...r, key: r.investigation_id, hint: `${r.investigation_id} ${r.title || ''}, ${r.primary_cause || '원인 미정'}, 직전 기간 ${r.prev_count}건` }))"
            @select="(r) => toList({ investigation: r.investigation_id })"
          >
            <template #title="{ item }">
              {{ formatProduct(item) }} <span class="font-normal text-[#c4c8cf]">/</span> {{ item.defect_type }}
              <span v-if="cleanTitle(item.title)" class="ml-1 text-xs font-normal text-muted-foreground">· {{ cleanTitle(item.title) }}</span>
            </template>
          </RankList>
        </div>
      </Card>
    </template>

    <template #priority>
      <Card :title="titles.priority" description="발생은 선택 기간 기준, 추정 손실은 해당 조사의 전체 누적 기준입니다" :padded="false">
        <template #beside-title>
          <!-- 1순위 조사의 대표 RMA 상세 (FR-01) -->
          <RouterLink
            v-if="data?.priority[0]?.rma_id"
            :to="`/rmas/${data.priority[0].rma_id}/case`"
            class="-my-1 inline-flex items-center rounded-md px-1.5 py-1 text-[12px] font-medium leading-none text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {{ data.priority[0].investigation_id }} 대표 케이스 보기
          </RouterLink>
        </template>
        <div class="overflow-x-auto px-5 pb-4 pt-3">
          <Skeleton v-if="!data" class="h-48" />
          <p v-else-if="!data.priority.length" class="py-10 text-center text-sm text-muted-foreground">선택한 기간에 등록된 RMA가 없습니다</p>
          <table v-else class="w-full min-w-[680px] text-left text-sm [&_td]:pr-4 [&_th]:pr-4">
            <thead class="text-xs text-muted-foreground">
              <tr>
                <th class="py-2 text-left font-medium">순위</th><th class="text-left font-medium">반복 불량 조사</th><th class="text-left font-medium">불량 유형</th>
                <th class="text-left font-medium">발생</th><th class="text-left font-medium" title="선택 기간이 아닌 해당 조사의 전체 누적 추정 손실입니다">추정 손실 (조사 누적)</th><th class="text-left font-medium"><RiskTip /></th>
                <th class="text-left font-medium">점수</th><th class="text-left font-medium"><UrgencyTip /></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in data.priority" :key="r.investigation_id" class="cursor-pointer border-t hover:bg-muted/50" title="누르면 이 조사에 묶인 RMA를 엽니다" @click="toList({ investigation: r.investigation_id })">
                <td class="py-2.5 font-semibold tabular">{{ i + 1 }}</td>
                <td class="py-2.5">
                  <span class="block font-medium">{{ cleanTitle(r.title) || `${r.defect_type} 반복` }}</span>
                  <span class="text-xs text-muted-foreground">{{ r.investigation_id }}</span>
                </td>
                <td class="py-2.5">{{ r.defect_type }}</td>
                <td class="py-2.5 text-left tabular">{{ r.count }}건 <span class="text-xs text-muted-foreground">/ {{ r.defect_qty }}개</span></td>
                <td class="py-2.5 text-left tabular">{{ fmtWon(r.loss) }}</td>
                <td class="py-2.5">
                  <!-- 위험도는 하나만: 고위험(CRITICAL·재발·최근 급증)이면 고위험, 아니면 최고 심각도 -->
                  <Badge v-if="r.high_risk" tone="red" :title="`최고 심각도 ${r.top_severity}`">고위험</Badge>
                  <Badge v-else :tone="SEVERITY_TONE[r.top_severity]">{{ r.top_severity }}</Badge>
                </td>
                <td class="py-2.5 text-left" @click.stop><ScoreTip :score="r.score" :breakdown="r.breakdown" :evidence="r.evidence" /></td>
                <td class="py-2.5"><Badge :tone="URGENCY_TONE[r.urgency]">{{ r.urgency }}</Badge></td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </template>

    <template #trend>
      <TrendWidget :title="titles.trend" :from="from" :to="to" y-label="RMA 발생건수 (건)" />
    </template>
  </WidgetBoard>

  <!-- 추정 손실 상세 모달 -->
  <Dialog
    v-model:open="lossModalOpen"
    title="가정 단가 기반 추정 손실 상세"
    :description="`${from} ~ ${to} 기간 손실 원장(loss_ledger) 기준`"
    width="max-w-2xl"
  >
    <div v-if="data" class="space-y-5">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="rounded-xl border bg-muted/30 p-4">
          <p class="text-xs font-medium text-muted-foreground">선택 기간 추정 손실 ({{ fmtPeriodShort(from, to) }})</p>
          <p class="mt-1.5 text-2xl font-bold tracking-tight tabular">{{ fmtWon(data.kpis.loss.value) }}</p>
          <p class="mt-1 text-xs text-muted-foreground">
            <span v-if="data.kpis.loss.change_pct != null" :class="data.kpis.loss.change_pct > 0 ? 'font-semibold text-sk-red' : data.kpis.loss.change_pct < 0 ? 'font-semibold text-[#20866a]' : ''">
              {{ deltaShort(data.kpis.loss.change_pct) }}
            </span>
            <span v-if="data.kpis.loss.change_pct != null"> 직전 동기간 대비</span>
            <span v-else>직전 동기간 비교 데이터 없음</span>
          </p>
        </div>
        <div class="rounded-xl border bg-muted/30 p-4">
          <p class="text-xs font-medium text-muted-foreground">주요 조사 TOP {{ lossBreakdown.rows.length }} 누적 손실 (전체 기간)</p>
          <p class="mt-1.5 text-2xl font-bold tracking-tight tabular">{{ fmtWon(lossBreakdown.topSum) }}</p>
          <p class="mt-1 text-xs text-muted-foreground">기간 제한 없이 해당 조사 전체 누적 합계</p>
        </div>
      </div>

      <div>
        <div class="mb-2.5 flex items-center justify-between">
          <h3 class="text-sm font-semibold">조사별 추정 손실 내역</h3>
          <span class="text-xs text-muted-foreground">항목 클릭 시 해당 RMA 조회로 이동</span>
        </div>
        <p v-if="!lossBreakdown.rows.length" class="rounded-lg border py-8 text-center text-sm text-muted-foreground">
          선택한 기간에 집계된 조사 손실 내역이 없습니다
        </p>
        <ul v-else class="divide-y rounded-xl border">
          <li v-for="(r, idx) in lossBreakdown.rows" :key="r.investigation_id">
            <button
              type="button"
              class="flex w-full flex-col gap-1.5 px-4 py-3 text-left transition hover:bg-muted/50"
              @click="openLossItem(r)"
            >
              <div class="flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <span class="mr-2 inline-flex size-5 items-center justify-center rounded bg-muted text-[11px] font-bold tabular text-muted-foreground">{{ idx + 1 }}</span>
                  <span class="font-medium text-foreground">{{ cleanTitle(r.title) || `${r.defect_type} 반복` }}</span>
                  <span class="ml-2 text-xs text-muted-foreground">{{ r.investigation_id }} · {{ r.defect_type }}</span>
                </div>
                <span class="shrink-0 text-sm font-bold tabular">{{ fmtWon(r.loss) }}</span>
              </div>
              <div class="flex items-center gap-3 pl-7">
                <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-chart-track">
                  <div class="h-full rounded-full bg-sk-red" :style="{ width: `${Math.max(4, Math.round(((r.loss || 0) / lossBreakdown.maxLoss) * 100))}%` }" />
                </div>
                <span class="shrink-0 text-xs text-muted-foreground tabular">{{ r.count }}건 / {{ r.defect_qty }}개</span>
              </div>
            </button>
          </li>
        </ul>
      </div>

      <p class="rounded-lg bg-muted/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
        실제 회계 정산 금액이 아닌 가정 단가 기반 손실 원장(<code class="font-mono">loss_ledger.occurred_at</code>) 합계입니다. 상단 총액은 선택 기간 발생분이며, 아래 조사별 금액은 해당 조사의 누적 추정 손실입니다.
      </p>
    </div>

    <template #footer>
      <Button variant="outline" size="sm" @click="lossModalOpen = false; toPatterns()">불량 패턴 분석 보기</Button>
      <Button size="sm" @click="lossModalOpen = false">닫기</Button>
    </template>
  </Dialog>

</template>
