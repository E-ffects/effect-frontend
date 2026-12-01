<script setup>
import { computed } from 'vue'
import { Info } from 'lucide-vue-next'
import HoverTip from './ui/HoverTip.vue'

// KPI 영역은 한 줄: 왼쪽 "주요 현황", 오른쪽 "KPI". 아래 위젯 판(WidgetBoard, 4열·gap-4)과 같은 간격을 쓴다.
// 12열 격자에서 3칸이 위젯 1열과 정확히 같은 폭(3·열폭 + 2·간격 = 위젯 열폭)이라, 카드 가장자리가 위젯 가장자리와 같은 선에 놓인다.
// - 주요 현황 카드 3개: 왼쪽 반(위젯 1~2열 자리)에 3등분, KPI 카드 2개: 오른쪽 반(위젯 3열, 4열 자리)에 한 열씩 (경계선까지 위젯과 일치)
// - 주요 현황 카드 4개(고객대응): 왼쪽 2/3에 4등분, KPI 카드 2개: 오른쪽 1/3에 2등분 (바깥 가장자리만 위젯과 일치)
const props = defineProps({
  overviewLabel: { type: String, default: '주요 현황' },
  performanceLabel: String,
  overview: { type: Number, default: 3 }, // 주요 현황 카드 수
})
const four = computed(() => props.overview >= 4)
</script>

<template>
  <div class="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
    <section :class="four ? 'xl:col-span-8' : 'xl:col-span-6'" class="min-w-0">
      <p class="mb-2.5 text-left text-[17px] font-bold tracking-tight text-foreground">{{ overviewLabel }}</p>
      <div :class="four ? 'xl:grid-cols-4' : 'xl:grid-cols-3'" class="grid grid-cols-2 gap-4"><slot name="overview" /></div>
    </section>
    <section :class="four ? 'xl:col-span-4' : 'xl:col-span-6'" class="min-w-0">
      <p class="mb-2.5 flex items-center gap-1.5 text-left text-[17px] font-bold tracking-tight text-foreground">
        KPI
        <HoverTip :width="240" :delay="300">
          <span class="inline-flex items-center gap-0.5 text-[12px] font-semibold tracking-normal text-muted-foreground">가안 <Info class="size-3" /></span>
          <template #content>성과 KPI의 산식과 목표값은 확정 전 가안입니다. 각 카드의 ⓘ에서 산정 기준을 확인하세요.</template>
        </HoverTip>
      </p>
      <div class="grid grid-cols-2 gap-4"><slot name="performance" /></div>
    </section>
  </div>
</template>
