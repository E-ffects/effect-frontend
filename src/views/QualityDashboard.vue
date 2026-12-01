<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Banknote, Package, Repeat } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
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
// 반복 조사·우선순위 행 → 그 조사의 대표 RMA 케이스 (Spring 응답 rma_id). 패턴 화면은 아직 숨김
const toCase = (rmaId) => rmaId && router.push(`/rmas/${rmaId}/case`)

function scrollToRepeat() {
  document.getElementById('w-repeat')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

const cleanTitle = (t) => (t ? String(t).replace(/\s*[—–-]\s*공통점\s*추적\s*$/, '').trim() : '')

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
    :link="data?.priority[0]?.rma_id ? { label: `${data.priority[0].investigation_id} 대표 케이스 보기`, to: `/rmas/${data.priority[0].rma_id}/case` } : null"
    :from="from" :to="to" :editing="editing"
    @apply="apply" @edit="editing = true"
  />

  <!-- ⑤ KPI: 주요 현황 3 | 품질 성과 KPI 3 (3/3 균등 배치, 아래 4열 위젯과 중앙선·간격 일치) -->
  <KpiSection performance-label="품질 성과" :overview="3" :performance="3">
    <template #overview>
      <template v-if="data">
        <KpiCard label="총 RMA" :icon="Package" :value="data.kpis.total_rma.value" unit="건" :delta="deltaShort(data.kpis.total_rma.change_pct)" :delta-tone="tone(data.kpis.total_rma.change_pct)" note="직전 동기간 대비" @click="toList()" />
        <KpiCard label="반복 불량 패턴" :icon="Repeat" :value="data.kpis.repeat_patterns.value" unit="개" :delta="data.kpis.repeat_patterns.new ? `신규 ${data.kpis.repeat_patterns.new}` : ''" delta-tone="warn" note="같은 패턴 2건 이상 기준" @click="scrollToRepeat" />
        <KpiCard label="가정 단가 기반 추정 손실" :icon="Banknote" :value="fmtWon(data.kpis.loss.value)" :delta="deltaShort(data.kpis.loss.change_pct)" :delta-tone="tone(data.kpis.loss.change_pct)" note="선택 기간 발생분" @click="toList()" />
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
            @select="(r) => toCase(r.rma_id)"
          >
            <template #title="{ item }">{{ item.product }} <span class="font-normal text-[#c4c8cf]">/</span> {{ item.defect_type }}</template>
          </RankList>
        </div>
      </Card>
    </template>

    <template #priority>
      <Card :title="titles.priority" :padded="false">
        <div class="overflow-x-auto px-5 pb-4 pt-3">
          <Skeleton v-if="!data" class="h-48" />
          <p v-else-if="!data.priority.length" class="py-10 text-center text-sm text-muted-foreground">선택한 기간에 등록된 RMA가 없습니다</p>
          <table v-else class="w-full min-w-[680px] text-left text-sm [&_td]:pr-4 [&_th]:pr-4">
            <thead class="text-xs text-muted-foreground">
              <tr>
                <th class="py-2 text-left font-medium">순위</th><th class="text-left font-medium">반복 불량 조사</th><th class="text-left font-medium">불량 유형</th>
                <th class="text-left font-medium">발생</th><th class="text-left font-medium">가정 단가 기반 추정 손실</th><th class="text-left font-medium"><RiskTip /></th>
                <th class="text-left font-medium">점수</th><th class="text-left font-medium"><UrgencyTip /></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in data.priority" :key="r.investigation_id" class="cursor-pointer border-t hover:bg-muted/50" title="누르면 이 조사의 제품·불량 유형으로 RMA 조회를 엽니다" @click="toList({ product: r.product, defectType: r.defect_type })">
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

</template>
