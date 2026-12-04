<script setup>
import { computed, ref } from 'vue'
import { ArrowUpRight, CheckCircle2, Link2, Scale, ShieldAlert } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import CauseLocation from '@/components/case/CauseLocation.vue'
import SimilarCaseDialog from '@/components/case/SimilarCaseDialog.vue'
import { fmtDate } from '@/lib/api'
import { useMeta } from '@/lib/meta'
import { EVIDENCE, INCIDENT_STATUS, QA_VERDICT, RECURRENCE, pick } from '@/lib/caseLabels'

// 케이스의 OUTPUT (품질관리자): 원인 분석·유사 사례·생산 이력·영향 Lot·재발·개선 탭. AI 명세 3-3 result를 그대로 그린다
const props = defineProps({ result: Object, trace: Array })
const meta = useMeta()
const showPcbViewer = computed(() => (meta.value?.domain?.viewer || 'pcb3d') === 'pcb3d')
const r = computed(() => props.result || {})
const candidates = computed(() => r.value.cause_candidates || [])
const checks = computed(() => Object.fromEntries((r.value.qa_review?.candidate_checks || []).map((c) => [c.rank, c])))
const STATUS = { SUFFICIENT: { label: '근거 충분', tone: 'green' }, PARTIAL: { label: '일부 충족', tone: 'yellow' }, INSUFFICIENT: { label: '근거 부족', tone: 'gray' } }

// 생산 이력: 원인 후보·유출 원인의 근거 중 생산·검사 기록(유사 사례 제외)을 모은다
const lotSignals = computed(() => {
  const seen = new Set()
  const out = []
  for (const e of [...candidates.value.flatMap((c) => c.evidence || []), ...(r.value.escape_candidates || []).flatMap((x) => x.evidence || [])]) {
    if (e.type === 'SIMILAR_CASE' || seen.has(e.summary)) continue
    seen.add(e.summary)
    out.push(e)
  }
  return out
})
const lotTrace = computed(() => (props.trace || []).find((t) => t.agent === 'MANUFACTURING')?.action)

const lots = computed(() => r.value.candidate_lots || { items: [], total: 0 })
const showAllLots = ref(false)
const lotRows = computed(() => (showAllLots.value ? lots.value.items : lots.value.items.slice(0, 6)))
const sharedText = (it) => {
  const s = it.shared?.[0]
  if (!s) return '—'
  return s.type === 'EQUIPMENT' ? `${s.process_name} ${s.equipment_id} · ${s.gap_hours}h 차` : `자재 ${s.material_lot_id}`
}

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const existingIssue = computed(() => {
  const ex = r.value.existing_issue || null
  if (!ex) return null
  if (ex.decided_at && String(ex.decided_at).slice(0, 10) > localToday()) return null
  return ex
})
const incident = computed(() => r.value.incident || null)
const qaVerdict = computed(() => r.value.qa_review?.verdict || null)
const causeComparison = computed(() => r.value.cause_comparison || null)
const candidateName = (code) => candidates.value.find((c) => c.cause_code === code)?.cause_name || code || '—'
const CERTAINTY = { CONFIRMED: '확정', PROBABLE: '추정' }
const rec = computed(() => r.value.recurrence_check)
const improvement = computed(() => r.value.drafts?.improvement || {})
const card = 'rounded-[14px] border bg-card shadow-card p-5'

// 분석 결과는 탭으로 나눈다 (원인 판정 카드는 CaseView에서 탭 위에 고정)
const TABS = computed(() => [
  { key: 'cause', label: '원인 분석', sub: '원인 후보 · 위치', note: `후보 ${candidates.value.length}` },
  { key: 'similar', label: '유사 사례', sub: '같은 증상 과거 사례', note: `${r.value.similar_cases?.length || 0}건` },
  { key: 'lot', label: '생산 이력', sub: 'Lot · 공정 기록', note: `이상 신호 ${lotSignals.value.length}` },
  { key: 'impact', label: '영향 Lot', sub: '같은 설비 · 자재', note: `${lots.value.total}개` },
  { key: 'recur', label: '재발·개선', sub: '재발 판정 · 개선안', note: rec.value ? pick(RECURRENCE, rec.value.status).label : '-' },
])
const tab = ref('cause')
// 유사 사례를 누르면 그 RMA를 요약한 팝업
const picked = ref(null)
const pickedOpen = ref(false)
function pick_(s) {
  picked.value = s
  pickedOpen.value = true
}
</script>

<template>
  <div class="grid gap-4">
    <!-- 기존 불량 추가 반품 제안 (content.result.existing_issue가 있을 때만 표시) -->
    <section
      v-if="existingIssue"
      aria-label="기존 불량 추가 반품 제안"
      class="rounded-[14px] border border-brand-line bg-card p-5 shadow-card"
    >
      <header class="flex flex-wrap items-center gap-2">
        <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-soft text-primary">
          <Link2 class="size-4" aria-hidden="true" />
        </span>
        <h3 class="text-[15px] font-bold">{{ existingIssue.suggestion || '기존 불량 추가 반품' }}</h3>
        <Badge v-if="existingIssue.where" tone="purple">{{ existingIssue.where }}</Badge>
        <Badge v-if="existingIssue.cause_name" tone="red">
          {{ existingIssue.cause_name }}<template v-if="CERTAINTY[existingIssue.certainty]"> · {{ CERTAINTY[existingIssue.certainty] }}</template>
        </Badge>
        <RouterLink
          v-if="existingIssue.base_rma_id"
          :to="`/rmas/${existingIssue.base_rma_id}/case`"
          class="ml-auto inline-flex items-center gap-1 rounded-lg border border-brand-line bg-brand-soft/60 px-2.5 py-1 text-xs font-semibold text-primary transition hover:bg-brand-soft"
        >
          참고 사례 {{ existingIssue.base_rma_id }}
          <ArrowUpRight class="size-3.5" aria-hidden="true" />
        </RouterLink>
      </header>
      <p v-if="existingIssue.reason" class="mt-2.5 text-sm leading-relaxed text-[#3b404a]">{{ existingIssue.reason }}</p>
      <p
        v-if="existingIssue.investigation_id || existingIssue.decided_at || existingIssue.related_count"
        class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground tabular"
      >
        <span v-if="existingIssue.investigation_id">연결 조사 {{ existingIssue.investigation_id }}</span>
        <span v-if="existingIssue.decided_at">· 판정일 {{ fmtDate(existingIssue.decided_at) }}</span>
        <span v-if="existingIssue.related_count">· 동일 범위 판정 {{ existingIssue.related_count }}건</span>
      </p>
    </section>

    <!-- 진행 중 사건 · 격리 범위 카드 (result.incident가 있을 때 표시) -->
    <section
      v-if="incident"
      aria-label="진행 중 사건 및 격리 범위"
      :class="incident.status === 'ONGOING' ? 'border-red-200 bg-card' : 'bg-card'"
      class="rounded-[14px] border p-5 shadow-card"
    >
      <header class="flex flex-wrap items-center gap-2">
        <span
          :class="incident.status === 'ONGOING' ? 'bg-red-50 text-[#d91d40]' : 'bg-muted text-[#4a505c]'"
          class="grid size-7 shrink-0 place-items-center rounded-lg"
        >
          <ShieldAlert class="size-4" aria-hidden="true" />
        </span>
        <h3 class="text-[15px] font-bold">사건 판단 · 격리 범위</h3>
        <Badge :tone="pick(INCIDENT_STATUS, incident.status).tone">{{ pick(INCIDENT_STATUS, incident.status).label }}</Badge>
        <Badge v-if="incident.where" tone="outline">{{ incident.where }}</Badge>
        <Badge v-if="incident.neighbor_returns > 0" tone="yellow">인접 반품 {{ incident.neighbor_returns }}건</Badge>
      </header>
      <p v-if="incident.basis" class="mt-2.5 text-sm leading-relaxed text-[#3b404a]">{{ incident.basis }}</p>
      <div
        v-if="incident.containment"
        :class="incident.status === 'ONGOING' ? 'border-red-200/80 bg-red-50/50 text-[#8f1229]' : 'border-border bg-muted/50 text-[#3b404a]'"
        class="mt-3 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed"
      >
        <b class="mr-1.5 font-semibold">격리 검토</b>{{ incident.containment }}
      </div>
    </section>

    <!-- 회색 트랙 위 세그먼트 탭: 좁은 폭에서는 가로 스크롤로 겹침 방지 -->
    <div class="overflow-x-auto">
      <nav v-slide-pill="'seg-pill'" role="tablist" aria-label="분석 결과" class="seg grid min-w-[560px] grid-cols-5">
        <button
          v-for="t in TABS" :key="t.key" role="tab" :aria-selected="tab === t.key"
          class="seg-item min-w-0 px-3 py-2.5 text-left"
          @click="tab = t.key"
        >
          <span class="flex items-baseline gap-1.5 whitespace-nowrap">
            <span class="text-sm font-bold">{{ t.label }}</span>
            <span :class="tab === t.key ? 'text-primary' : ''" class="truncate text-xs font-semibold tabular">{{ t.note }}</span>
          </span>
          <span class="mt-0.5 block truncate text-[11px] font-medium opacity-70">{{ t.sub }}</span>
        </button>
      </nav>
    </div>

    <!-- 원인 분석: 원인 위치(그림만) + 박빙 비교 + 원인 후보 -->
    <CauseLocation v-if="showPcbViewer && candidates.length && tab === 'cause'" :result="r" compact />

    <!-- 박빙일 때 1·2순위 비교 카드 (result.cause_comparison.close_call) -->
    <section
      v-if="causeComparison?.close_call"
      v-show="tab === 'cause'"
      aria-label="1·2순위 박빙 비교"
      class="rounded-[14px] border border-amber-200 bg-card p-5 shadow-card"
    >
      <header class="flex flex-wrap items-center gap-2">
        <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-amber-50 text-[#a8711a]">
          <Scale class="size-4" aria-hidden="true" />
        </span>
        <h3 class="text-[15px] font-bold">1·2순위 박빙 비교</h3>
        <Badge tone="yellow">점수 차 {{ Number(causeComparison.margin ?? 0).toFixed(2) }}</Badge>
        <span class="ml-auto text-xs font-semibold text-[#4a505c]">
          1순위 {{ candidateName(causeComparison.top) }} <span class="font-normal text-muted-foreground">vs</span> 2순위 {{ candidateName(causeComparison.runner_up) }}
        </span>
      </header>
      <p v-if="causeComparison.why_top" class="mt-2.5 text-sm leading-relaxed text-[#3b404a]">{{ causeComparison.why_top }}</p>

      <div class="mt-3 grid gap-2.5 sm:grid-cols-2">
        <div class="rounded-lg border bg-muted/40 p-3">
          <p class="text-xs font-semibold text-[#3b404a]">1순위 단독 근거 · {{ candidateName(causeComparison.top) }}</p>
          <div v-if="causeComparison.only_top?.length" class="mt-1.5 flex flex-wrap gap-1.5">
            <Badge v-for="item in causeComparison.only_top" :key="item" tone="blue">{{ item }}</Badge>
          </div>
          <p v-else class="mt-1 text-xs text-muted-foreground">단독 근거 없음 (공통 근거 위주)</p>
        </div>
        <div class="rounded-lg border bg-muted/40 p-3">
          <p class="text-xs font-semibold text-[#3b404a]">2순위 단독 근거 · {{ candidateName(causeComparison.runner_up) }}</p>
          <div v-if="causeComparison.only_runner_up?.length" class="mt-1.5 flex flex-wrap gap-1.5">
            <Badge v-for="item in causeComparison.only_runner_up" :key="item" tone="gray">{{ item }}</Badge>
          </div>
          <p v-else class="mt-1 text-xs text-muted-foreground">단독 근거 없음</p>
        </div>
      </div>

      <div v-if="causeComparison.tell_apart?.length" class="mt-3 rounded-lg bg-amber-50/60 p-3">
        <p class="text-xs font-semibold text-[#8a5a0d]">두 원인을 가를 확인</p>
        <ul class="mt-1.5 grid gap-1.5">
          <li v-for="t in causeComparison.tell_apart" :key="t.cause_code" class="flex flex-wrap items-baseline gap-2 text-xs leading-relaxed">
            <Badge tone="outline">{{ t.cause_name }}</Badge>
            <span class="text-[#3b404a]">{{ t.check }}</span>
          </li>
        </ul>
      </div>
    </section>

    <!-- 원인 후보 -->
    <section v-show="tab === 'cause'" :class="card">
      <header class="flex items-center gap-2">
        <h3 class="text-[15px] font-bold">원인 상세 및 후보</h3>
        <span class="ml-auto text-xs text-muted-foreground">과거 확정·추정 사례 대조 · 상태: 제시</span>
      </header>
      <div>
        <ol class="mt-3 grid gap-2">
          <li v-for="c in candidates" :key="c.cause_code" :class="c.rank === 1 ? 'border-brand-line bg-brand-soft/60' : ''" class="rounded-lg border p-3.5">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span :class="c.rank === 1 ? 'text-primary' : 'text-muted-foreground'" class="text-sm font-bold tabular">{{ c.rank }}</span>
              <b class="text-[15px] font-semibold">{{ c.cause_name }}</b>
              <span class="text-sm text-muted-foreground">{{ c.process_name }}<template v-if="c.equipment_id"> · {{ c.equipment_id }}</template></span>
              <span class="ml-auto flex items-center gap-2">
                <span class="h-1.5 w-20 rounded-full bg-muted"><span class="block h-1.5 rounded-full" :class="c.rank === 1 ? 'bg-primary' : 'bg-[#9aa1ad]'" :style="{ width: Math.round(c.score * 100) + '%' }" /></span>
                <span class="w-9 text-right text-xs font-semibold tabular">{{ c.score.toFixed(2) }}</span>
                <Badge v-if="checks[c.rank]" :tone="pick(STATUS, checks[c.rank].evidence_status).tone">{{ pick(STATUS, checks[c.rank].evidence_status).label }}</Badge>
              </span>
            </div>
            <p class="mt-1.5 text-sm leading-relaxed text-[#3b404a]">{{ c.explanation }}</p>
            <ul v-if="c.evidence?.length" class="mt-2 grid gap-1">
              <li v-for="e in c.evidence" :key="e.ref_id + e.summary" class="flex items-baseline gap-2 text-xs">
                <Badge :tone="pick(EVIDENCE, e.type).tone">{{ pick(EVIDENCE, e.type).label }}</Badge>
                <span class="text-[#3b404a]">{{ e.summary }}</span>
              </li>
            </ul>
            <p v-if="checks[c.rank]?.missing?.length" class="mt-2 text-xs text-[#a8711a]">부족한 근거: {{ checks[c.rank].missing.join(', ') }}</p>
          </li>
        </ol>
        <div v-if="r.qa_review" class="mt-3 rounded-lg bg-muted/60 p-3.5">
          <div class="flex flex-wrap items-center gap-1.5">
            <b class="text-sm font-semibold">QA 검토</b>
            <Badge v-if="qaVerdict" :tone="pick(QA_VERDICT, qaVerdict.status).tone">
              {{ qaVerdict.label || pick(QA_VERDICT, qaVerdict.status).label }}
            </Badge>
            <Badge v-if="r.qa_review.needs_approval" tone="red">승인 필요</Badge>
            <Badge v-for="a in r.qa_review.approval_reasons" :key="a" tone="outline">{{ a }}</Badge>
          </div>
          <p v-if="r.qa_review.review_note || qaVerdict?.reason" class="mt-1.5 text-sm leading-relaxed text-[#3b404a]">
            {{ r.qa_review.review_note || qaVerdict?.reason }}
          </p>
          <div v-if="qaVerdict?.next_checks?.length" class="mt-2.5 rounded-md border bg-card/80 px-3 py-2.5">
            <p class="text-xs font-semibold text-[#3b404a]">다음 확인</p>
            <ul class="mt-1.5 grid gap-1">
              <li v-for="(item, idx) in qaVerdict.next_checks" :key="idx" class="flex items-start gap-1.5 text-xs leading-relaxed text-[#3b404a]">
                <CheckCircle2 class="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{{ item }}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <div class="grid grid-cols-1 gap-4">
      <!-- 생산 이력: Lot 이력·이상 신호 -->
      <section v-show="tab === 'lot'" :class="card">
        <header class="flex items-center gap-2">
          <h3 class="text-[15px] font-bold">Lot 이력 · 이상 신호</h3>
        </header>
        <div>
          <p v-if="r.trace_summary" class="mt-2 text-sm"><b class="font-semibold tabular">{{ r.trace_summary.lot_id }}</b> <span class="text-muted-foreground">· {{ r.trace_summary.spec_id }} · {{ r.trace_summary.part_no }}</span></p>
          <p v-if="lotTrace" class="mt-1 text-xs leading-relaxed text-muted-foreground">{{ lotTrace }}</p>
          <ul class="mt-3 grid gap-1.5">
            <li v-for="e in lotSignals" :key="e.summary" class="flex items-baseline gap-2 text-xs">
              <Badge :tone="pick(EVIDENCE, e.type).tone">{{ pick(EVIDENCE, e.type).label }}</Badge>
              <span class="text-[#3b404a]">{{ e.summary }}</span>
              <span class="ml-auto shrink-0 text-muted-foreground tabular">{{ fmtDate(e.occurred_at) }}</span>
            </li>
            <li v-if="!lotSignals.length" class="text-xs text-muted-foreground">이 Lot에서 확인된 이상 신호가 없습니다.</li>
          </ul>
          <div v-for="x in r.escape_candidates || []" :key="x.escape_code" class="mt-3 rounded-lg bg-muted/60 p-3 text-xs">
            <b class="text-[13px] font-semibold">유출 원인 · {{ x.escape_name }}</b>
            <p class="mt-1 leading-relaxed text-[#3b404a]">{{ x.summary }}</p>
          </div>
        </div>
      </section>

      <!-- 재발·개선: 재발 판정 · 개선안 -->
      <section v-show="tab === 'recur'" :class="card">
        <header class="flex flex-wrap items-center gap-2">
          <h3 class="text-[15px] font-bold">재발 판정 · 개선안</h3>
          <span v-if="rec" class="ml-auto inline-flex flex-wrap items-center gap-1.5">
            <Badge v-if="rec.same_lot_followup" tone="yellow" title="같은 Lot에서 이미 반품이 접수된 동일 재발 사건의 후속 반품">
              동일 Lot 후속 반품<template v-if="rec.checks?.prior_returns_on_lot"> (선행 {{ rec.checks.prior_returns_on_lot }}건)</template>
            </Badge>
            <Badge :tone="pick(RECURRENCE, rec.status).tone">{{ pick(RECURRENCE, rec.status).label }}</Badge>
          </span>
        </header>
        <div>
          <p v-if="rec" class="mt-2 text-sm leading-relaxed text-[#3b404a]">{{ rec.reason }}</p>
          <p v-if="rec?.corrective_action" class="mt-1 text-xs text-muted-foreground">비교한 조치 {{ rec.corrective_action.corrective_action_id }} · {{ rec.corrective_action.description }} ({{ fmtDate(rec.corrective_action.implemented_at) }} 시행)</p>
          <div class="mt-3 grid gap-2">
            <div v-for="p in improvement.process || []" :key="p.cause_code" class="rounded-lg border p-3 text-xs">
              <b class="text-[13px] font-semibold">공정 개선</b> <span class="text-muted-foreground">· {{ p.owner_dept }}</span>
              <p class="mt-1 font-medium">{{ p.standard_action }}</p>
              <p class="mt-1 leading-relaxed text-[#3b404a]">{{ p.action }}</p>
            </div>
            <div v-for="p in improvement.inspection || []" :key="p.escape_code" class="rounded-lg border p-3 text-xs">
              <b class="text-[13px] font-semibold">검사 기준 개선</b>
              <p class="mt-1 font-medium">{{ p.standard_action }}</p>
              <p class="mt-1 leading-relaxed text-[#3b404a]">{{ p.action }}</p>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- 영향 Lot -->
    <section v-show="tab === 'impact'" :class="card">
      <header class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 class="text-[15px] font-bold">영향 후보 Lot</h3>
        <span class="text-sm text-muted-foreground tabular">{{ lots.total }}개</span>
        <span class="text-xs text-muted-foreground">같은 설비 ±{{ lots.window_hours || 24 }}시간 또는 같은 자재 Lot · QA 확인용</span>
      </header>
      <div>
        <div class="mt-3 overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b text-left text-xs text-muted-foreground">
                <th class="py-2 pr-3 font-semibold">Lot</th><th class="py-2 pr-3 font-semibold">제품</th><th class="py-2 pr-3 font-semibold">대표 공통점</th>
                <th class="py-2 pr-3 text-right font-semibold">공통점</th><th class="py-2 pr-3 font-semibold">1순위 원인 설비</th>
                <th class="py-2 pr-3 text-right font-semibold">출하 수량</th><th class="py-2 text-right font-semibold">기존 반품</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="it in lotRows" :key="it.lot_id" class="border-b last:border-b-0">
                <td class="py-2 pr-3 font-semibold tabular">{{ it.lot_id }}</td>
                <td class="py-2 pr-3 text-muted-foreground">{{ it.spec_id }}</td>
                <td class="py-2 pr-3">{{ sharedText(it) }}</td>
                <td class="py-2 pr-3 text-right tabular">{{ it.shared_count }}</td>
                <td class="py-2 pr-3"><Badge v-if="it.matches_top_cause" tone="red">공유</Badge><span v-else class="text-xs text-muted-foreground">—</span></td>
                <td class="py-2 pr-3 text-right tabular">{{ it.shipped ? it.shipped_boards?.toLocaleString() : '미출하' }}</td>
                <td :class="it.known_returns ? 'font-bold text-[#d91d40]' : ''" class="py-2 text-right tabular">{{ it.known_returns }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <button v-if="lots.items.length > 6" type="button" class="mt-2 text-xs font-semibold text-[#4269af] underline-offset-4 hover:underline" @click="showAllLots = !showAllLots">
          {{ showAllLots ? '접기' : `목록 ${lots.items.length}개 모두 보기` }}<template v-if="lots.total > lots.items.length"> (전체 {{ lots.total }}개 중 상위 {{ lots.items.length }}개)</template>
        </button>
      </div>
    </section>

    <!-- 유사 사례 -->
    <section v-show="tab === 'similar'" :class="card">
      <header class="flex items-center gap-2">
        <h3 class="text-[15px] font-bold">유사 사례 <span class="text-sm font-normal text-muted-foreground">같은 증상 · 분석 시점 이전 확정분</span></h3>
      </header>
      <ul class="mt-3 grid gap-2 md:grid-cols-2">
        <li v-for="s in r.similar_cases" :key="s.rma_id">
         <button type="button" class="block w-full rounded-lg border p-3 text-left text-xs transition-colors hover:border-[#cfd3da] hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50" :aria-label="`${s.rma_id} 요약 보기`" @click="pick_(s)">
          <div class="flex items-center gap-2">
            <b class="text-[13px] font-semibold tabular">{{ s.rma_id }}</b>
            <Badge :tone="s.certainty === 'CONFIRMED' ? 'green' : 'blue'">{{ s.certainty === 'CONFIRMED' ? '확정 원인' : '추정 원인' }}</Badge>
            <span class="ml-auto font-semibold tabular">{{ s.similarity.toFixed(2) }}</span>
          </div>
          <p v-if="s.basis" class="mt-1 text-[11px] text-muted-foreground">일치 · {{ s.basis.replaceAll('+', ' · ') }}</p>
          <p class="mt-1 text-[#3b404a]">{{ s.cause_name || s.cause_code }}<template v-if="s.equipment_id"> · {{ s.equipment_id }}</template> · {{ fmtDate(s.opened_at) }}<template v-if="s.days_to_resolve != null"> · <span class="font-medium text-foreground tabular">처리 {{ s.days_to_resolve }}일</span></template></p>
          <p v-if="s.past_action || s.corrective_actions?.[0]?.description" class="mt-1 truncate text-[#2f3542]">
            <span class="font-semibold text-muted-foreground">과거 조치</span> {{ s.past_action || s.corrective_actions[0].description }}<template v-if="s.corrective_actions?.[0]?.implemented_at"> <span class="text-muted-foreground tabular">({{ fmtDate(s.corrective_actions[0].implemented_at) }})</span></template>
          </p>
          <p class="mt-1 line-clamp-2 text-muted-foreground">{{ s.snippet }}</p>
         </button>
        </li>
        <li v-if="!r.similar_cases?.length" class="text-xs text-muted-foreground">분석 시점 이전에 확정된 같은 증상 사례가 없습니다.</li>
      </ul>
      <SimilarCaseDialog v-model:open="pickedOpen" :similar="picked" />
    </section>
  </div>
</template>
