<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
import MRmaCard from '@/components/mobile/MRmaCard.vue'
import MState from '@/components/mobile/MState.vue'
import { api } from '@/lib/api'
import { useLoad } from '@/lib/useLoad'
import { CS_STATUS } from '@/lib/caseLabels'

// 조회: 검색어·처리 상태는 URL에 둔다. 어시스턴트가 보낸 다른 필터(기간·제품 등)도 그대로 적용하고 칩으로 보인다
const route = useRoute()
const router = useRouter()
const SIZE = 20
const KEYS = ['q', 'product', 'defectType', 'classification', 'status', 'severity', 'recurrence', 'investigation', 'from', 'to', 'overDays']
const LABELS = { product: '제품', defectType: '불량 유형', classification: '분류 상태', severity: '심각도', recurrence: '재발 판정', investigation: '조사', from: '접수 시작', to: '접수 종료', overDays: '경과일' }
const filters = computed(() => Object.fromEntries(KEYS.filter((k) => route.query[k]).map((k) => [k, route.query[k]])))
const others = computed(() => Object.entries(filters.value).filter(([k]) => LABELS[k]))
const set = (patch) => router.replace({ query: Object.fromEntries(Object.entries({ ...route.query, ...patch }).filter(([, v]) => v)) })

const text = ref(String(route.query.q || ''))
let timer = null
watch(text, (v) => {
  clearTimeout(timer)
  timer = setTimeout(() => v.trim() !== String(route.query.q || '') && set({ q: v.trim() }), 300)
})
onBeforeUnmount(() => clearTimeout(timer))

const size = ref(SIZE)
watch(filters, () => (size.value = SIZE))
const list = useLoad(() => api('/rmas', { query: { ...filters.value, page: 1, size: size.value } }), () => [JSON.stringify(filters.value), size.value])
const items = computed(() => list.data.value?.items || [])
</script>

<template>
  <div class="mx-auto max-w-xl space-y-3 p-4">
    <label class="flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-4">
      <Search class="size-4 shrink-0 text-[#b9becf]" />
      <input v-model="text" type="search" enterkeyhint="search" placeholder="RMA 번호, 품번, 고객사, 증상" aria-label="RMA 검색" class="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#8d93a8]" />
    </label>
    <div class="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
      <button v-for="s in [['', '전체'], ...Object.entries(CS_STATUS).map(([k, v]) => [k, v.label])]" :key="s[0]" class="min-h-10 shrink-0 rounded-full border px-4 text-[13px]" :class="(route.query.status || '') === s[0] ? 'border-white bg-white font-semibold text-[#1c1d22]' : 'border-white/15 text-[#b9becf]'" @click="set({ status: s[0] })">{{ s[1] }}</button>
    </div>
    <div v-if="others.length" class="flex flex-wrap gap-1.5">
      <button v-for="[k, v] in others" :key="k" class="min-h-9 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-3 text-[12px] text-cyan-100" :aria-label="`${LABELS[k]} 조건 해제`" @click="set({ [k]: '' })">{{ LABELS[k] }} {{ v }}{{ k === 'overDays' ? '일 이상' : '' }} ✕</button>
    </div>

    <MState :loading="list.loading.value && !items.length" :error="list.error.value" :empty="!items.length" empty-text="조건에 맞는 RMA가 없습니다" @retry="list.reload">
      <p class="mb-2 text-[12px] text-[#9ba1b5]">{{ list.data.value.total.toLocaleString() }}건</p>
      <div class="space-y-2.5">
        <MRmaCard v-for="r in items" :key="r.rma_id" :item="r" />
        <button v-if="items.length < list.data.value.total && size < 100" class="min-h-11 w-full rounded-full border border-white/16 text-[13px]" :disabled="list.loading.value" @click="size = Math.min(100, size + SIZE)">더 보기</button>
        <p v-else-if="items.length < list.data.value.total" class="text-center text-[12px] text-[#9ba1b5]">검색어를 더해 범위를 좁혀 주세요.</p>
      </div>
    </MState>
  </div>
</template>
