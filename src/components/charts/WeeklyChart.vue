<script setup>
import { computed, ref, useId } from 'vue'
import { useWidth } from './useWidth'
import { CHART } from '@/lib/chart'
import { ACTION_CATEGORY } from '@/lib/actionLabels'

// 주차별 추이 (v4): SK Red 선 + 아래로 옅어지는 면, 흰 점, 점선 격자. 대책 시행일은 SK Orange 점선. 지점 클릭.
const props = defineProps({
  points: { type: Array, default: () => [] }, // [{ from, to, label, count }]
  markers: { type: Array, default: () => [] }, // [{ date, label, category, description }]
  hint: String, // 점선 읽는 법 한 줄 (대책 표시가 있을 때만 보인다)
  yLabel: { type: String, default: '발생 건수(건)' },
  height: { type: Number, default: 220 },
  markerClickable: Boolean, // 대책 표시를 누를 수 있는가 (효과 판정 화면을 열 수 있는 역할만)
})
const emit = defineEmits(['select', 'select-marker'])

const gid = `trend-fill-${useId()}`
const root = ref(null)
const W = useWidth(root)
// 위쪽 여백(t)은 '대책 완료' 글자 자리: 그래프 선·점은 이 아래에만 그려져 글자를 가리지 않는다
const pad = { l: 36, r: 16, t: 26, b: 30 }
const hover = ref(null)
const hoverMarker = ref(null) // 마우스를 올린 대책 표시(같은 날짜 묶음)의 순번

const yMax = computed(() => {
  const m = Math.max(3, ...props.points.map((p) => p.count))
  return Math.ceil(m * 1.05)
})
const yTicks = computed(() => {
  const n = Math.min(3, yMax.value) // v4: 0 · 1/3 · 2/3 · 최대
  return Array.from({ length: n + 1 }, (_, i) => Math.round((yMax.value / n) * i))
})
const innerW = computed(() => W.value - pad.l - pad.r)
const innerH = computed(() => props.height - pad.t - pad.b)
const n = computed(() => props.points.length)
const x = (i) => pad.l + (n.value <= 1 ? innerW.value / 2 : (innerW.value * i) / (n.value - 1))
const y = (v) => pad.t + innerH.value - (v / yMax.value) * innerH.value
const path = computed(() => props.points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.count)}`).join(' '))
const area = computed(() => (n.value ? `${path.value} L${x(n.value - 1)},${y(0)} L${x(0)},${y(0)} Z` : ''))
const labelEvery = computed(() => Math.max(1, Math.ceil(n.value / Math.max(1, Math.floor(innerW.value / 56)))))
const empty = computed(() => n.value > 0 && props.points.every((p) => !p.count))
const dateLabel = (p) => p.from.slice(5).replace('-', '.') // 10-05 → 10.05

// 대책 시행 표시: 같은 날짜의 대책은 한 점선으로 묶는다. 위치를 계산하고, 글자끼리 겹치면 앞의 것만 글자를 남긴다 (점선은 모두 그림)
const markerItems = computed(() => {
  const byDate = new Map()
  for (const m of props.markers) {
    const mx = markerX(m)
    if (mx == null) continue
    const g = byDate.get(m.date) || { date: m.date, x: mx, items: [] }
    g.items.push(m)
    byDate.set(m.date, g)
  }
  const groups = [...byDate.values()].sort((a, b) => a.x - b.x)
  let lastEnd = -Infinity
  for (const g of groups) {
    g.text = g.items.length > 1 ? `대책 시행 ${g.items.length}건` : '대책 시행'
    g.labelW = g.items.length > 1 ? 76 : 52
    g.anchorEnd = g.x + 4 + g.labelW > W.value - 2 // 오른쪽 끝에 붙으면 글자를 점선 왼쪽에
    g.labelX = g.anchorEnd ? g.x - 4 - g.labelW : g.x + 4
    g.showLabel = g.labelX >= lastEnd + 6
    if (g.showLabel) lastEnd = g.labelX + g.labelW
  }
  return groups
})

const markerTip = computed(() => {
  const g = markerItems.value[hoverMarker.value]
  if (!g) return null
  const right = g.x > W.value * 0.6 // 오른쪽에 치우친 점선이면 말풍선을 왼쪽으로 편다
  return { g, style: { top: `${pad.t + 4}px`, ...(right ? { right: `${W.value - g.x - 10}px` } : { left: `${g.x - 10}px` }) } }
})
const idOf = (m) => String(m.label || '').split(' ')[0] // "CA-000041 INSPECTION" → "CA-000041"
const pickMarker = (g) => props.markerClickable && emit('select-marker', { ...g.items[0], id: idOf(g.items[0]) })
const tipCategory = (m) => ACTION_CATEGORY[m.category] || m.category || ''
const tipDate = (m) => String(m.date).slice(5)

// 그래프 아래 안내: 대책 시행 한 줄 (첫 사례 + 외 N건, 전체 목록은 마우스를 올리면)
const markerSummary = computed(() => {
  const list = [...props.markers].sort((a, b) => a.date.localeCompare(b.date))
  if (!list.length) return null
  const first = list[0]
  return {
    text: `${markerText(first)}` + (list.length > 1 ? ` 외 ${list.length - 1}건` : ''),
    full: list.map(markerText).join('\n'),
  }
})

// 대책 한 줄: "11-03 · 검사 강화 · Lot별 IST 시험 추가". 내용이 없는 예전 응답은 "ID 코드"를 그대로 쓴다
function markerText(m) {
  const md = String(m.date).slice(5)
  const parts = m.description || m.category ? [md, ACTION_CATEGORY[m.category] || m.category, m.description] : [md, m.label]
  return parts.filter(Boolean).join(' · ')
}

function markerX(m) {
  const t = new Date(m.date).getTime()
  const i = props.points.findIndex((p) => new Date(p.from).getTime() <= t && t <= new Date(p.to).getTime())
  if (i < 0) return null
  const p = props.points[i]
  const frac = (t - new Date(p.from)) / (new Date(p.to) - new Date(p.from) + 86400000)
  const next = i < n.value - 1 ? x(i + 1) : x(i)
  return x(i) + (next - x(i)) * frac
}
</script>

<template>
  <div ref="root" class="relative w-full">
    <svg v-if="W > 0" :width="W" :height="height" class="block" role="img" :aria-label="`${yLabel} 주차별 추이`">
      <defs>
        <linearGradient :id="gid" x1="0" y1="0" x2="0" y2="1">
          <stop :stop-color="CHART.red" stop-opacity="0.12" />
          <stop offset="1" :stop-color="CHART.red" stop-opacity="0" />
        </linearGradient>
      </defs>
      <g v-for="t in yTicks" :key="t">
        <line :x1="pad.l" :x2="W - pad.r" :y1="y(t)" :y2="y(t)" :stroke="CHART.grid" :stroke-dasharray="t ? '3 4' : null" />
        <text :x="pad.l - 10" :y="y(t) + 3.5" text-anchor="end" font-size="12" :fill="CHART.label">{{ t }}</text>
      </g>
      <path :d="area" :fill="`url(#${gid})`" />
      <path :d="path" fill="none" :stroke="CHART.red" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      <g v-for="(g, gi) in markerItems" :key="g.date">
        <line :x1="g.x" :x2="g.x" :y1="pad.t - 8" :y2="y(0)" :stroke="CHART.orange" :stroke-width="hoverMarker === gi ? 2.5 : 1.5" stroke-dasharray="4 4" />
        <text
          v-if="g.showLabel" :x="g.anchorEnd ? g.x - 4 : g.x + 4" :y="pad.t - 10"
          :text-anchor="g.anchorEnd ? 'end' : 'start'" font-size="12" font-weight="600" :fill="CHART.orangeText"
          :text-decoration="hoverMarker === gi ? 'underline' : 'none'"
        >{{ g.text }}</text>
      </g>
      <g v-for="(p, i) in points" :key="p.from">
        <text v-if="i % labelEvery === 0" :x="x(i)" :y="height - 9" text-anchor="middle" font-size="12" :fill="CHART.label">{{ dateLabel(p) }}</text>
        <circle
          :cx="x(i)" :cy="y(p.count)" :r="hover === i ? 6 : 3"
          :fill="hover === i ? CHART.red : '#fff'" :stroke="CHART.red" stroke-width="1.7"
          class="transition-[r] duration-150"
        />
        <rect
          :x="x(i) - innerW / Math.max(1, n) / 2" :y="pad.t" :width="innerW / Math.max(1, n)" :height="innerH" fill="transparent"
          class="cursor-pointer outline-none" tabindex="0" role="button" :aria-label="`${p.from} 주 ${p.count}건, 목록 보기`"
          @mouseenter="hover = i" @mouseleave="hover = null" @focus="hover = i" @blur="hover = null"
          @click="$emit('select', p)" @keydown.enter="$emit('select', p)"
        />
      </g>
      <!-- 대책 표시 위에 마우스를 올리면 내용이 보이고, (품질관리자는) 누르면 그 대책을 연다. 주차 막대보다 위에 그려 먼저 받는다 -->
      <g v-for="(g, gi) in markerItems" :key="'hit' + g.date">
        <rect
          v-for="(r, ri) in [{ x: g.x - 9, y: pad.t - 14, w: 18, h: y(0) - pad.t + 14 }, { x: g.labelX - 2, y: pad.t - 24, w: g.labelW + 4, h: 18 }]" :key="ri"
          :x="r.x" :y="r.y" :width="r.w" :height="r.h" fill="transparent"
          :class="markerClickable ? 'cursor-pointer' : 'cursor-help'" class="outline-none" tabindex="0" role="button"
          :aria-label="`${g.date} 대책 ${g.items.length}건: ${g.items.map(markerText).join(', ')}`"
          @mouseenter="hoverMarker = gi" @mouseleave="hoverMarker = null" @focus="hoverMarker = gi" @blur="hoverMarker = null"
          @click="pickMarker(g)" @keydown.enter="pickMarker(g)"
        />
      </g>
      <text v-if="empty" :x="W / 2" :y="pad.t + innerH / 2" text-anchor="middle" font-size="13" fill="#9da4ae">선택 조건에 발생 사례가 없습니다</text>
    </svg>
    <div
      v-if="hover != null"
      class="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-[#242a35] px-2.5 py-1.5 text-[12px] text-white shadow-[0_6px_18px_#242a3530]"
      :style="{ left: x(hover) + 'px', top: y(points[hover].count) - 12 + 'px' }"
    >
      {{ points[hover].from }} ~ {{ points[hover].to }}, <b>{{ points[hover].count }}건</b>, 클릭해 사례 조회
    </div>
    <div
      v-if="markerTip"
      class="pointer-events-none absolute z-10 w-max max-w-[300px] rounded-lg bg-[#242a35] px-3 py-2 text-[12px] leading-snug text-white shadow-[0_6px_18px_#242a3530]"
      :style="markerTip.style"
    >
      <p v-for="m in markerTip.g.items" :key="m.label" class="[&:not(:first-child)]:mt-2">
        <b class="font-semibold">{{ tipDate(m) }} · {{ tipCategory(m) || m.label }}</b>
        <span v-if="m.description" class="mt-0.5 block text-white/85">{{ m.description }}</span>
      </p>
      <p v-if="markerClickable" class="mt-2 border-t border-white/15 pt-1.5 text-white/65">클릭해 이 대책 보기</p>
    </div>
    <p v-if="markerSummary" class="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-chart-label" :title="markerSummary.full">
      <span class="inline-block h-3 shrink-0 border-l-[1.5px] border-dashed border-sk-orange" />
      <span class="shrink-0">대책 시행:</span>
      <span class="truncate">{{ markerSummary.text }}</span>
    </p>
    <p v-if="markerSummary && hint" class="mt-0.5 text-[12px] text-chart-label">{{ hint }}</p>
  </div>
</template>
