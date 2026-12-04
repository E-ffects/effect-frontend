<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CheckCircle2, ChevronRight, Clock, Inbox, Wallet } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import Card from '@/components/ui/Card.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import BarList from '@/components/charts/BarList.vue'
import DashboardHeader from '@/components/DashboardHeader.vue'
import KpiCard from '@/components/KpiCard.vue'
import KpiSection from '@/components/KpiSection.vue'
import TrendWidget from '@/components/TrendWidget.vue'
import WidgetBoard from '@/components/WidgetBoard.vue'
import { api, fmtDate, fmtWon } from '@/lib/api'
import { rateCalc } from '@/lib/format'
import { localToday, usePeriod } from '@/lib/meta'
import { reportLoadError } from '@/lib/state'
import { CS_STATUS, LEVEL_TONE, pick } from '@/lib/caseLabels'

// 고객대응 대시보드 (Spring GET /api/dashboard/cs + /api/dashboard/trend + /api/rmas, CS 전용)
const router = useRouter()
const todayStr = localToday()
const { from, to, apply } = usePeriod(30, todayStr)
const data = ref(null)
const periodRmas = ref(null)
const statusTotals = ref(null)
const waiting = ref(null)
const editing = ref(false)

const titles = {
  customerTop5: '고객사별 반품 접수 TOP 5',
  statusBreakdown: '처리 상태별 현황',
  trend: '주간 반품 접수 추이',
  rmaStatus: 'RMA 현황',
}

// 기본 배치: 중앙 좌측 반(고객사 TOP5 1/4 + 처리 상태별 현황 1/4) | 중앙 우측 반(주간 추이 1/2) | 하단 전체(RMA 현황)
const defaultLayout = [
  { id: 'customerTop5', width: 'quarter', hidden: false },
  { id: 'statusBreakdown', width: 'quarter', hidden: false },
  { id: 'trend', width: 'half', hidden: false },
  { id: 'rmaStatus', width: 'full', hidden: false },
]

async function fetchAllPeriodRmas(f, t) {
  const first = await api('/rmas', { query: { from: f, to: t, page: 1, size: 100 } }).catch(() => ({ items: [], total: 0 }))
  const items = [...(first?.items || [])]
  const totalPages = Math.min(20, Math.ceil((first?.total || 0) / 100))
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        api('/rmas', { query: { from: f, to: t, page: i + 2, size: 100 } }).catch(() => ({ items: [] })),
      ),
    )
    for (const r of rest) items.push(...(r?.items || []))
  }
  return items
}

let loadSeq = 0
watch(
  [from, to],
  async () => {
    const seq = ++loadSeq
    const f = from.value
    const t = to.value
    data.value = null
    periodRmas.value = null
    statusTotals.value = null
    waiting.value = null
    try {
      const [csRes, allRmas, waitRes, openRes, respRes, closedRes] = await Promise.all([
        api('/dashboard/cs', { query: { from: f, to: t } }),
        fetchAllPeriodRmas(f, t),
        api('/rmas', { query: { from: f, to: t, status: 'OPEN', sort: 'opened_at:desc', page: 1, size: 50 } }).catch(() => ({ items: [], total: 0 })),
        api('/rmas', { query: { from: f, to: t, status: 'OPEN', page: 1, size: 1 } }).catch(() => ({ total: 0 })),
        api('/rmas', { query: { from: f, to: t, status: 'RESPONDED', page: 1, size: 1 } }).catch(() => ({ total: 0 })),
        api('/rmas', { query: { from: f, to: t, status: 'CLOSED', page: 1, size: 1 } }).catch(() => ({ total: 0 })),
      ])
      if (seq !== loadSeq) return
      data.value = csRes
      periodRmas.value = allRmas
      statusTotals.value = {
        OPEN: openRes?.total || 0,
        RESPONDED: respRes?.total || 0,
        CLOSED: closedRes?.total || 0,
      }
      waiting.value = waitRes || { items: [], total: 0 }
    } catch (e) {
      if (seq !== loadSeq) return
      reportLoadError(e)
      waiting.value = { items: [], total: 0 }
    }
  },
  { immediate: true },
)

// 오늘 날짜부터 접수일까지 지난 날 수
const elapsed = (openedAt) => Math.max(0, Math.round((new Date(todayStr) - new Date(String(openedAt).slice(0, 10))) / 86400000))
const toList = (query) => router.push({ path: '/rmas', query })

// CS 성과 KPI 1 (xlsx 기준): 첫 회신 기한 준수율 (접수 후 24시간 내 첫 고객 회신, 목표 95% 이상)
const firstReplySlaKpi = computed(() => {
  const r = data.value?.kpis?.first_reply_sla_rate
  if (!r) return null
  const ach = r.value == null ? null : Math.min(100, Math.round((r.value / 95) * 1000) / 10)
  return {
    value: r.value,
    delta: ach != null ? `달성 ${ach}%` : '',
    deltaTone: r.value == null ? 'muted' : r.value >= 95 ? 'up-good' : r.value >= 85 ? 'warn' : 'down-bad',
    note: r.den ? `목표 95% · ${r.num.toLocaleString()}/${r.den.toLocaleString()}건` : '24시간 경과 접수 0건',
    calc: rateCalc(r),
  }
})

// CS 성과 KPI 2 (xlsx 기준): 고객 조치 이행률 (처리 방법 결정 RMA 중 조치 실행 기록 비율, 목표 95% 이상)
const actionExecKpi = computed(() => {
  const r = data.value?.kpis?.customer_action_execution_rate
  if (!r) return null
  const ach = r.value == null ? null : Math.min(100, Math.round((r.value / 95) * 1000) / 10)
  return {
    value: r.value,
    delta: ach != null ? `달성 ${ach}%` : '',
    deltaTone: r.value == null ? 'muted' : r.value >= 95 ? 'up-good' : r.value >= 90 ? 'warn' : 'down-bad',
    note: r.den ? `목표 95% · ${r.num.toLocaleString()}/${r.den.toLocaleString()}건` : '처리 결정 건 0건',
    calc: rateCalc(r),
  }
})

// 고객사별 접수 TOP 5
const customerTop5 = computed(() => {
  if (!periodRmas.value) return null
  const counts = new Map()
  for (const r of periodRmas.value) {
    const name = r.customer_name || '미지정 고객사'
    counts.set(name, (counts.get(name) || 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    // '고객사 A01(차량 전장 Tier1)' → 고객사 코드와 업종을 두 줄로
    .map(([name, value]) => ({ key: name, label: name.replace(/\s*\(/, '\n('), value }))
})

// CS 처리 상태별 분포: 접수(미회신)·회신 완료(처리 대기)·처리 완료는 겹치지 않고, 합이 전체와 같다 (위 막대와 같은 값)
const statusBreakdown = computed(() => {
  if (!statusTotals.value) return null
  const c = statusTotals.value
  const total = c.OPEN + c.RESPONDED + c.CLOSED
  const pctOf = (v) => (total ? Math.round((v / total) * 1000) / 10 : 0)
  const segments = [
    { key: 'OPEN', label: CS_STATUS.OPEN.label, bar: 'bg-sk-red', value: c.OPEN, pct: pctOf(c.OPEN) },
    { key: 'RESPONDED', label: '회신 후 대기', bar: 'bg-blue-500', value: c.RESPONDED, pct: pctOf(c.RESPONDED) },
    { key: 'CLOSED', label: CS_STATUS.CLOSED.label, bar: 'bg-emerald-500', value: c.CLOSED, pct: pctOf(c.CLOSED) },
  ]
  const items = [
    { key: 'OPEN', label: `${CS_STATUS.OPEN.label} (미회신)`, bar: 'bg-sk-red', dot: 'bg-sk-red', value: c.OPEN, pct: pctOf(c.OPEN), filterStatus: 'OPEN' },
    { key: 'RESPONDED', label: `${CS_STATUS.RESPONDED.label} (처리 대기)`, bar: 'bg-blue-500', dot: 'bg-blue-500', value: c.RESPONDED, pct: pctOf(c.RESPONDED), filterStatus: 'RESPONDED' },
    { key: 'CLOSED', label: CS_STATUS.CLOSED.label, bar: 'bg-emerald-500', dot: 'bg-emerald-500', value: c.CLOSED, pct: pctOf(c.CLOSED), filterStatus: 'CLOSED' },
  ]
  return { total, segments, items }
})
</script>

<template>
  <DashboardHeader
    title="고객대응 대시보드"
    tagline="고객의 문제를 더 빠르고 정확하게 해결하세요."
    :crumb="false"
    :from="from"
    :to="to"
    :base-date="todayStr"
    :editing="editing"
    @apply="apply"
    @edit="editing = true"
  />

  <!-- KPI: 주요 현황 4 | CS 성과 KPI 2 -->
  <KpiSection performance-label="CS 성과" :overview="4" :performance="2">
    <template #overview>
      <template v-if="data">
        <KpiCard
          label="접수" :icon="Inbox" :value="data.kpis.received_count.toLocaleString()" unit="건" note="선택 기간에 접수된 RMA"
          @click="toList({ from, to })"
        />
        <KpiCard
          label="처리 중" :icon="Clock" :value="data.kpis.pending_count.toLocaleString()" unit="건" note="지금 종료되지 않은 전체 RMA"
          :clickable="false"
          :formula="{ expr: '처리 상태가 처리 완료(CLOSED)가 아닌 RMA 수', note: '회신 전(접수)과 회신 후 처리 대기(회신 완료)를 함께 셉니다.' }"
        />
        <KpiCard
          label="처리 종료" :icon="CheckCircle2" :value="data.kpis.closed_count.toLocaleString()" unit="건" note="선택 기간에 처리 완료된 RMA"
          :clickable="false"
          :formula="{ expr: '처리 실행(service_action.executed_at)이 선택 기간에 있는 종료 RMA 수' }"
        />
        <KpiCard
          label="추정 손실" :icon="Wallet" :value="fmtWon(data.kpis.estimated_loss_krw)" note="가정 단가 기반 추정 손실" :clickable="false"
          :formula="{ expr: '선택 기간에 발생한 손실(loss_ledger.occurred_at) 합계', note: '실제 금액이 아니라 가정 단가로 계산한 추정값입니다.' }"
        />
      </template>
      <template v-else><Skeleton v-for="i in 4" :key="i" class="h-[112px] rounded-xl" /></template>
    </template>

    <template #performance>
      <template v-if="data">
        <KpiCard
          performance
          label="첫 회신 기한 준수율"
          :value="firstReplySlaKpi?.value"
          unit="%"
          :delta="firstReplySlaKpi?.delta"
          :delta-tone="firstReplySlaKpi?.deltaTone"
          :note="firstReplySlaKpi?.note"
          :clickable="false"
          :formula="{
            expr: '접수 후 24시간 내 첫 고객 회신을 기록한 RMA ÷ 24시간 기한이 지난 접수 RMA × 100',
            calc: firstReplySlaKpi?.calc,
            note: '미회신 상태로 24시간 기한을 넘긴 건도 분모에 포함합니다. 임시 목표: 24시간 내 95% 이상.',
          }"
        />
        <KpiCard
          performance
          label="고객 조치 이행률"
          :value="actionExecKpi?.value"
          unit="%"
          :delta="actionExecKpi?.delta"
          :delta-tone="actionExecKpi?.deltaTone"
          :note="actionExecKpi?.note"
          :clickable="false"
          :formula="{
            expr: '처리 방법을 결정한 RMA 중 조치 실행을 기록한 RMA ÷ 처리 방법을 결정한 RMA × 100',
            calc: actionExecKpi?.calc,
            note: '초기 목표: 95% 이상 (v6 기준선 92.7%에서 약 2.3%p 개선).',
          }"
        />
      </template>
      <template v-else><Skeleton v-for="i in 2" :key="i" class="h-[112px] rounded-xl" /></template>
    </template>
  </KpiSection>

  <!-- 위젯 보드: 좌측 반(고객사 TOP5 + 처리 상태별 현황) | 우측 반(주간 접수 추이) | 하단 전체(RMA 현황) -->
  <WidgetBoard v-model:editing="editing" dashboard="cs" :titles="titles" :default-layout="defaultLayout">
    <template #customerTop5>
      <Card :title="titles.customerTop5" class="h-full">
        <Skeleton v-if="!customerTop5" class="h-44" />
        <p v-else-if="!customerTop5.length" class="py-12 text-center text-sm text-muted-foreground">선택한 기간에 접수된 RMA가 없습니다</p>
        <BarList v-else :items="customerTop5" label-width="8.5rem" @select="(it) => toList({ from, to, q: it.key })" />
      </Card>
    </template>

    <template #statusBreakdown>
      <Card :title="titles.statusBreakdown" class="h-full">
        <Skeleton v-if="!statusBreakdown" class="h-44" />
        <p v-else-if="!statusBreakdown.total" class="py-12 text-center text-sm text-muted-foreground">선택한 기간에 접수된 RMA가 없습니다</p>
        <div v-else class="flex flex-col gap-4 pt-1">
          <!-- 상단 통합 비율 막대 -->
          <div>
            <div class="mb-1.5 flex items-baseline justify-between text-xs text-muted-foreground">
              <span>기간 내 전체</span>
              <span class="font-semibold text-foreground tabular">총 {{ statusBreakdown.total.toLocaleString() }}건</span>
            </div>
            <div class="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                v-for="it in statusBreakdown.segments"
                :key="it.key"
                :class="it.bar"
                class="h-full transition-all duration-300"
                :style="{ width: `${it.pct}%` }"
                :title="`${it.label}: ${it.value.toLocaleString()}건 (${it.pct}%)`"
              />
            </div>
          </div>

          <!-- 3개 상태 컴팩트 행 (클릭 시 상태 필터 이동) -->
          <div class="space-y-2.5">
            <button
              v-for="it in statusBreakdown.items"
              :key="it.key"
              type="button"
              class="group block w-full rounded-lg px-1.5 py-1 text-left transition hover:bg-muted/60"
              @click="toList({ from, to, status: it.key })"
            >
              <div class="mb-1 flex items-center justify-between text-xs">
                <span class="flex items-center gap-1.5 font-medium text-foreground">
                  <span :class="it.dot" class="size-2 rounded-full" />
                  {{ it.label }}
                </span>
                <span class="tabular">
                  <b class="font-semibold text-foreground">{{ it.value.toLocaleString() }}건</b>
                  <span class="ml-1 text-muted-foreground">({{ it.pct }}%)</span>
                </span>
              </div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-chart-track">
                <div :class="it.bar" class="h-full rounded-full transition-all duration-300" :style="{ width: `${it.pct}%` }" />
              </div>
            </button>
          </div>
        </div>
      </Card>
    </template>

    <template #trend>
      <TrendWidget :title="titles.trend" :from="from" :to="to" y-label="RMA 접수건수 (건)" />
    </template>

    <template #rmaStatus>
      <Card :title="titles.rmaStatus" description="선택 기간 내 아직 고객에게 회신하지 않은 건, 최신 순" :padded="false">
        <template #actions>
          <button
            type="button" class="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            @click="toList({ from, to, status: 'OPEN', sort: 'opened_at:desc' })"
          >전체 {{ waiting?.total ?? '' }}건 보기<ChevronRight class="size-3.5" /></button>
        </template>
        <div class="overflow-x-auto px-5 pb-4 pt-1">
          <Skeleton v-if="!waiting" class="h-40" />
          <p v-else-if="!waiting.items.length" class="py-10 text-center text-sm text-muted-foreground">회신을 기다리는 RMA가 없습니다</p>
          <table v-else class="w-full min-w-[680px] table-fixed text-left text-sm">
            <colgroup><col class="w-[14%]" /><col class="w-[12%]" /><col class="w-[22%]" /><col class="w-[20%]" /><col class="w-[8%]" /><col class="w-[9%]" /><col class="w-[15%]" /></colgroup>
            <thead class="text-xs text-muted-foreground">
              <tr class="[&_th]:py-2 [&_th]:font-medium"><th>RMA ID</th><th>접수일</th><th>고객사</th><th>제품 · 불량</th><th>수량</th><th>수준</th><th>경과</th></tr>
            </thead>
            <tbody>
              <tr
                v-for="r in waiting.items.slice(0, 6)" :key="r.rma_id" tabindex="0"
                class="cursor-pointer border-t hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none [&_td]:py-2.5"
                @click="router.push(`/rmas/${r.rma_id}/case`)" @keydown.enter="router.push(`/rmas/${r.rma_id}/case`)"
              >
                <td class="font-medium">{{ r.rma_id }}</td>
                <td class="tabular">{{ fmtDate(r.opened_at) }}</td>
                <td class="truncate" :title="r.customer_name">{{ r.customer_name }}</td>
                <td class="truncate" :title="`${r.reported_part_no} ${r.minor_name || ''}`">{{ r.reported_part_no }} <span class="text-muted-foreground">{{ r.minor_name || '' }}</span></td>
                <td class="tabular">{{ r.claimed_defect_qty }}</td>
                <td><Badge v-if="r.analysis_level" :tone="LEVEL_TONE[r.analysis_level]">{{ r.analysis_level }}</Badge><span v-else class="text-muted-foreground">—</span></td>
                <td class="tabular" :class="elapsed(r.opened_at) > 7 ? 'font-medium text-orange-600' : ''">{{ elapsed(r.opened_at) }}일 <Badge class="ml-1" :tone="pick(CS_STATUS, r.cs_status).tone">{{ pick(CS_STATUS, r.cs_status).label }}</Badge></td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </template>
  </WidgetBoard>
</template>
