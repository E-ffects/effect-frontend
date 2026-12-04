<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Bot, Search, Share2 } from 'lucide-vue-next'
import MState from '@/components/mobile/MState.vue'
import MobileHandoffSheet from '@/components/MobileHandoffSheet.vue'
import { api } from '@/lib/api'
import { useLoad } from '@/lib/useLoad'

const route = useRoute()
const query = computed(() => Object.fromEntries(['from', 'to', 'product'].filter((k) => route.query[k]).map((k) => [k, route.query[k]])))
const view = useLoad(() => api('/patterns', { query: query.value }), () => JSON.stringify(query.value))
const focus = computed(() => String(route.query.patternId || ''))
const search = ref('')
const matched = (p) => [p.pattern_id, p.title, p.product, p.defect_type, p.primary_cause].filter(Boolean).join(' ').toLowerCase().includes(search.value.trim().toLowerCase())
const items = computed(() => (view.data.value?.patterns || []).filter(matched).sort((a, b) => (b.pattern_id === focus.value) - (a.pattern_id === focus.value)))
const shareItem = ref(null)
const share = (p) => (shareItem.value = { kind: 'pattern', id: p.pattern_id, product: p.product, defectType: p.defect_type, count: p.count, summary: [p.title, p.primary_cause].filter(Boolean).join(' · ') })
</script>

<template>
  <div class="mx-auto max-w-xl space-y-3 p-4">
    <label class="flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-4">
      <Search class="size-4 shrink-0 text-[#b9becf]" />
      <input v-model="search" type="search" placeholder="패턴 번호, 제품, 불량 유형" aria-label="불량 패턴 검색" class="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#8d93a8]" />
    </label>
    <p v-if="view.data.value?.period" class="text-[12px] text-[#9ba1b5]">{{ view.data.value.period.from }} ~ {{ view.data.value.period.to }}</p>
    <p v-if="focus && !search && !view.loading.value && !items.some((p) => p.pattern_id === focus)" role="status" class="text-[12.5px] text-amber-200">{{ focus }}은(는) 이 기간 목록에 없습니다.</p>
    <MState :loading="view.loading.value" :error="view.error.value" :empty="!items.length" :empty-text="search ? '검색 조건에 맞는 패턴이 없습니다' : '이 기간의 불량 패턴이 없습니다'" @retry="view.reload">
      <ul class="space-y-2.5">
        <li v-for="p in items" :key="p.pattern_id" class="rounded-2xl border bg-[#0b0f1f] p-3.5" :class="p.pattern_id === focus ? 'border-cyan-300/60' : 'border-white/12'">
          <div class="flex items-baseline justify-between gap-2"><b class="text-[14.5px]">{{ p.defect_type }} · {{ p.product }}</b><b class="shrink-0 tabular">{{ p.count }}건</b></div>
          <p class="mt-1 text-[12px] text-[#b9becf]">{{ p.pattern_id }}<template v-if="p.primary_cause"> · {{ p.primary_cause }}</template></p>
          <div class="mt-2.5 grid grid-cols-2 gap-2">
            <button class="flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/18 text-[13px]" @click="share(p)"><Share2 class="size-4" />부서 공유</button>
            <RouterLink :to="{ path: '/m/assistant', query: { patternId: p.pattern_id } }" class="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-white text-[13px] font-semibold text-[#1c1d22]"><Bot class="size-4" />질문하기</RouterLink>
          </div>
        </li>
      </ul>
    </MState>
    <MobileHandoffSheet :open="!!shareItem" :item="shareItem" @close="shareItem = null" />
  </div>
</template>
