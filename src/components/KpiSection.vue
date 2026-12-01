<script setup>
import { Info } from 'lucide-vue-next'
import HoverTip from './ui/HoverTip.vue'

// KPI 영역: 주요 현황 한 줄, 그 아래 성과 KPI 한 줄.
// 아래 위젯 판(WidgetBoard)과 같은 4열 격자·같은 간격(gap-4)이라 카드 가장자리가 위젯 가장자리와 정확히 같은 선에 놓인다.
// 카드는 격자 칸 단위로 자리를 잡는다(KpiCard의 span): 카드 4개는 한 칸씩, 3개는 1·1·2칸, 2개는 2칸씩.
defineProps({
  overviewLabel: { type: String, default: '주요 현황' },
  performanceLabel: String,
})
</script>

<template>
  <div class="mb-4 grid gap-4">
    <section class="min-w-0">
      <p class="mb-2.5 text-left text-[17px] font-bold tracking-tight text-foreground">{{ overviewLabel }}</p>
      <div class="grid grid-cols-2 gap-4 xl:grid-cols-4"><slot name="overview" /></div>
    </section>
    <section class="min-w-0">
      <p class="mb-2.5 flex items-center gap-1.5 text-left text-[17px] font-bold tracking-tight text-foreground">
        KPI
        <HoverTip :width="240" :delay="300">
          <span class="inline-flex items-center gap-0.5 text-[12px] font-semibold tracking-normal text-muted-foreground">가안 <Info class="size-3" /></span>
          <template #content>성과 KPI의 산식과 목표값은 확정 전 가안입니다. 각 카드의 ⓘ에서 산정 기준을 확인하세요.</template>
        </HoverTip>
      </p>
      <div class="grid grid-cols-2 gap-4 xl:grid-cols-4"><slot name="performance" /></div>
    </section>
  </div>
</template>
