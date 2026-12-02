<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import { AGENT_MSG_TYPE, AGENT_NAME, pick } from '@/lib/caseLabels'

const props = defineProps({
  messages: { type: Array, default: () => [] },
  orchestration: { type: Object, default: null },
})

const NODES = [
  { id: 'ORCHESTRATOR', label: '오케스트레이터', sub: '경로 · 조율', x: 320, y: 46, color: '#0f172a' },
  { id: 'QA', label: 'QA', sub: '판정 · 근거 검토', x: 112, y: 140, color: '#7c3aed' },
  { id: 'MANUFACTURING', label: '제조', sub: 'Lot · 추가 조사', x: 528, y: 140, color: '#2563eb' },
  { id: 'CAUSE_ANALYSIS', label: '원인분석', sub: '후보 · 재정렬', x: 192, y: 238, color: '#d91d40' },
  { id: 'CS', label: 'CS', sub: '고객 회신', x: 448, y: 238, color: '#059669' },
]
const NODE_MAP = Object.fromEntries(NODES.map((n) => [n.id, n]))

const ordered = computed(() => {
  const list = (props.messages || []).filter((m) => NODE_MAP[m.from] && NODE_MAP[m.to])
  return [...list].sort((a, b) => (a.id ?? 9999) - (b.id ?? 9999))
})

// -1 = 전체 보기, 0..N-1 = 해당 메시지 시점까지 재생
const cursor = ref(-1)
const playing = ref(false)
let timer = null

function stopPlay() {
  playing.value = false
  clearInterval(timer)
  timer = null
}

function startPlay() {
  if (!ordered.value.length) return
  stopPlay()
  if (cursor.value < 0 || cursor.value >= ordered.value.length - 1) cursor.value = 0
  playing.value = true
  timer = setInterval(() => {
    if (cursor.value >= ordered.value.length - 1) {
      stopPlay()
      return
    }
    cursor.value += 1
  }, 1250)
}

function togglePlay() {
  if (playing.value) stopPlay()
  else startPlay()
}

function stepPrev() {
  stopPlay()
  if (!ordered.value.length) return
  cursor.value = cursor.value <= 0 ? ordered.value.length - 1 : cursor.value - 1
}

function stepNext() {
  stopPlay()
  if (!ordered.value.length) return
  cursor.value = cursor.value >= ordered.value.length - 1 ? 0 : cursor.value + 1
}

function showAll() {
  stopPlay()
  cursor.value = -1
}

watch(() => props.messages, () => {
  stopPlay()
  cursor.value = -1
})
onBeforeUnmount(stopPlay)

const visibleMessages = computed(() => (cursor.value < 0 ? ordered.value : ordered.value.slice(0, cursor.value + 1)))
const activeMessage = computed(() => (cursor.value >= 0 ? ordered.value[cursor.value] : ordered.value[ordered.value.length - 1] || null))

const EDGE_STYLE = {
  REQUEST: { stroke: '#2563eb', dash: '', marker: 'url(#arrow-req)' },
  REPORT: { stroke: '#059669', dash: '5 4', marker: 'url(#arrow-rep)' },
  DECISION: { stroke: '#7c3aed', dash: '', marker: 'url(#arrow-dec)' },
}

// 같은 두 노드 사이 여러 메시지가 겹치지 않도록 곡률(offset)을 분산한다
const edges = computed(() => {
  const pairCount = {}
  return ordered.value.map((m, idx) => {
    const a = NODE_MAP[m.from]
    const b = NODE_MAP[m.to]
    const key = `${m.from}->${m.to}`
    const revKey = `${m.to}->${m.from}`
    const seq = (pairCount[key] = (pairCount[key] || 0) + 1)
    const hasRev = ordered.value.some((x) => x.from === m.to && x.to === m.from)

    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    const pad = 42
    const x1 = a.x + ux * pad
    const y1 = a.y + uy * pad
    const x2 = b.x - ux * pad
    const y2 = b.y - uy * pad

    // 법선 벡터로 곡선 제어점 계산
    const nx = -uy
    const ny = ux
    const baseCurve = hasRev || pairCount[revKey] ? 24 : 10
    const spread = baseCurve + (seq - 1) * 16
    const mx = (x1 + x2) / 2 + nx * spread
    const my = (y1 + y2) / 2 + ny * spread
    // 라벨 위치 (2차 베지어 t=0.5)
    const lx = 0.25 * x1 + 0.5 * mx + 0.25 * x2
    const ly = 0.25 * y1 + 0.5 * my + 0.25 * y2

    const style = EDGE_STYLE[m.type] || EDGE_STYLE.REPORT
    const isVisible = cursor.value < 0 || idx <= cursor.value
    const isActive = cursor.value >= 0 && idx === cursor.value
    return {
      idx,
      m,
      d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      lx,
      ly,
      style,
      isVisible,
      isActive,
    }
  })
})

const failedAgents = computed(() => new Set(props.orchestration?.failed || []))
const agentLabel = (code) => AGENT_NAME[code] || code || '—'
</script>

<template>
  <div v-if="ordered.length" class="rounded-xl border border-[#e6e8ec] bg-[#fafbfc] p-3.5">
    <div class="mb-2.5 flex flex-wrap items-center gap-2">
      <p class="text-xs font-bold text-[#111]">에이전트 협업 맵</p>
      <span class="text-[11px] text-[#6b717d]">메시지 {{ ordered.length }}건</span>
      <span class="hidden items-center gap-2 text-[10.5px] text-[#6b717d] sm:inline-flex">
        <span class="inline-flex items-center gap-1"><span class="inline-block h-0.5 w-3 bg-[#2563eb]" />요청</span>
        <span class="inline-flex items-center gap-1"><span class="inline-block h-0.5 w-3 border-t-2 border-dashed border-[#059669]" />보고</span>
        <span class="inline-flex items-center gap-1"><span class="inline-block h-0.5 w-3 bg-[#7c3aed]" />판정 전달</span>
      </span>
      <div class="ml-auto flex items-center gap-1">
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-md border bg-white px-2 py-1 text-[11px] font-semibold text-[#111] transition hover:bg-muted"
          @click="togglePlay"
        >
          <Pause v-if="playing" class="size-3" />
          <Play v-else class="size-3" />
          {{ playing ? '일시정지' : '순서 재생' }}
        </button>
        <button type="button" class="grid size-6 place-items-center rounded-md border bg-white text-[#4a505c] hover:bg-muted" aria-label="이전 메시지" @click="stepPrev">
          <SkipBack class="size-3" />
        </button>
        <button type="button" class="grid size-6 place-items-center rounded-md border bg-white text-[#4a505c] hover:bg-muted" aria-label="다음 메시지" @click="stepNext">
          <SkipForward class="size-3" />
        </button>
        <button
          v-if="cursor >= 0"
          type="button"
          class="inline-flex items-center gap-1 rounded-md border bg-white px-2 py-1 text-[11px] font-medium text-[#5f6673] hover:bg-muted"
          @click="showAll"
        >
          <RotateCcw class="size-3" />전체
        </button>
      </div>
    </div>

    <div class="overflow-x-auto">
      <svg viewBox="0 0 640 286" class="mx-auto block w-full min-w-[460px] max-w-[640px]" role="img" aria-label="에이전트 5개 간 협업 화살표 맵">
        <defs>
          <marker id="arrow-req" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
          </marker>
          <marker id="arrow-rep" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
          </marker>
          <marker id="arrow-dec" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
          </marker>
        </defs>

        <!-- 화살표 -->
        <g v-for="e in edges" :key="e.idx" class="cursor-pointer" @click="stopPlay(); cursor = e.idx">
          <path
            :d="e.d"
            fill="none"
            :stroke="e.style.stroke"
            :stroke-dasharray="e.style.dash || undefined"
            :stroke-width="e.isActive ? 2.8 : 1.5"
            :stroke-opacity="!e.isVisible ? 0.08 : e.isActive ? 1 : cursor < 0 ? 0.45 : 0.3"
            :marker-end="e.isVisible ? e.style.marker : undefined"
            class="transition-all duration-200"
          />
          <g v-if="e.isActive || (cursor < 0 && e.m.id != null)" :opacity="e.isActive ? 1 : 0.72">
            <circle :cx="e.lx" :cy="e.ly" :r="e.isActive ? 10 : 8" :fill="e.isActive ? e.style.stroke : '#ffffff'" :stroke="e.style.stroke" stroke-width="1.2" />
            <text
              :x="e.lx"
              :y="e.ly + 3.2"
              text-anchor="middle"
              :fill="e.isActive ? '#ffffff' : e.style.stroke"
              font-size="8.5"
              font-weight="700"
            >
              {{ e.m.id ?? e.idx + 1 }}
            </text>
          </g>
        </g>

        <!-- 에이전트 5개 노드 -->
        <g v-for="n in NODES" :key="n.id">
          <rect
            :x="n.x - 54"
            :y="n.y - 24"
            width="108"
            height="48"
            rx="12"
            :fill="
              activeMessage && (activeMessage.from === n.id || activeMessage.to === n.id) && cursor >= 0
                ? '#ffffff'
                : '#ffffff'
            "
            :stroke="
              failedAgents.has(n.id)
                ? '#d97706'
                : activeMessage && (activeMessage.from === n.id || activeMessage.to === n.id) && cursor >= 0
                  ? n.color
                  : '#d8dde6'
            "
            :stroke-width="activeMessage && (activeMessage.from === n.id || activeMessage.to === n.id) && cursor >= 0 ? 2.5 : 1.2"
            class="transition-all duration-200"
          />
          <circle :cx="n.x - 38" :cy="n.y - 5" r="4" :fill="failedAgents.has(n.id) ? '#d97706' : n.color" />
          <text :x="n.x - 28" :y="n.y - 1" font-size="11.5" font-weight="700" fill="#111">{{ n.label }}</text>
          <text :x="n.x" :y="n.y + 14" text-anchor="middle" font-size="9.5" fill="#6b717d">{{ n.sub }}</text>
        </g>
      </svg>
    </div>

    <!-- 현재 선택/재생 중인 메시지 캡션 -->
    <div v-if="activeMessage" class="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border bg-white px-3 py-2 text-xs">
      <span class="font-bold text-[#111] tabular">
        <template v-if="cursor >= 0">{{ cursor + 1 }}/{{ ordered.length }}</template>
        <template v-else>전체 {{ ordered.length }}건 중 마지막</template>
      </span>
      <span v-if="activeMessage.id != null" class="font-semibold text-[#5f6673] tabular">#{{ activeMessage.id }}</span>
      <span class="rounded bg-[#f1f3f5] px-1.5 py-0.5 text-[11px] font-semibold text-[#3b404a]">
        {{ agentLabel(activeMessage.from) }} → {{ agentLabel(activeMessage.to) }}
      </span>
      <Badge v-if="activeMessage.type" :tone="pick(AGENT_MSG_TYPE, activeMessage.type).tone" class="!px-1.5 !py-0 !text-[10px]">
        {{ pick(AGENT_MSG_TYPE, activeMessage.type).label }}
      </Badge>
      <span v-if="activeMessage.reply_to != null" class="text-[11px] font-semibold text-violet-700">
        ↳ #{{ activeMessage.reply_to }}에 대한 답
      </span>
      <span class="min-w-0 flex-1 text-[#3b404a]">{{ activeMessage.content }}</span>
    </div>
  </div>
</template>
