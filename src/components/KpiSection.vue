<script setup>
import { computed } from 'vue'
import { Info } from 'lucide-vue-next'
import HoverTip from './ui/HoverTip.vue'

// KPI 영역은 한 줄: 왼쪽 "주요 현황", 오른쪽 "KPI". 아래 위젯 판(WidgetBoard, 4열·gap-4)과 같은 간격·중앙선을 쓴다.
// 12열 격자 기준:
// - QA(3/3): 왼쪽 반(lg:col-span-6, 3등분) + 오른쪽 반(lg:col-span-6, 3등분) → 중앙선·외곽선 모두 아래 4열 위젯 판과 정확히 일치
// - CS(4/2): 왼쪽 2/3(lg:col-span-8, 4등분) + 오른쪽 1/3(lg:col-span-4, 2등분) → 6개 카드 모두 동일 폭·동일 gap-4
const props = defineProps({
  overviewLabel: { type: String, default: '주요 현황' },
  performanceLabel: String,
  overview: { type: Number, default: 3 }, // 주요 현황 카드 수 (3 또는 4)
  performance: { type: Number, default: 3 }, // KPI 카드 수 (QA 3, CS 2)
})
const four = computed(() => props.overview >= 4)
const perfThree = computed(() => props.performance >= 3)
</script>

<template>
  <div class="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
    <section :class="four ? 'lg:col-span-8' : 'lg:col-span-6'" class="min-w-0">
      <p class="mb-2.5 text-left text-[17px] font-bold tracking-tight text-foreground">{{ overviewLabel }}</p>
      <div :class="four ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'" class="grid gap-4"><slot name="overview" /></div>
    </section>
    <section :class="four ? 'lg:col-span-4' : 'lg:col-span-6'" class="min-w-0">
      <p class="mb-2.5 flex items-center gap-1.5 text-left text-[17px] font-bold tracking-tight text-foreground">
        KPI
        <HoverTip :width="240" :delay="300">
          <span class="inline-flex items-center gap-0.5 text-[12px] font-semibold tracking-normal text-muted-foreground">가안 <Info class="size-3" /></span>
          <template #content>성과 KPI의 산식과 목표값은 확정 전 가안입니다. 각 카드의 ⓘ에서 산정 기준을 확인하세요.</template>
        </HoverTip>
      </p>
      <div :class="perfThree ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'" class="grid gap-4"><slot name="performance" /></div>
    </section>
  </div>
</template>
