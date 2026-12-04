<script setup>
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bot, Search, Share2 } from 'lucide-vue-next'
import MState from '@/components/mobile/MState.vue'
import MobileHandoffSheet from '@/components/MobileHandoffSheet.vue'
import { api, fmtDate, fmtDateTime } from '@/lib/api'
import { useLoad } from '@/lib/useLoad'

// 만들어 둔 AI 보고서 (단건 RMA · 불량 패턴): 검색, 읽기, 부서 공유, 질문. 생성·수정은 PC에서 한다
const route = useRoute()
const router = useRouter()
const tab = computed(() => (route.query.mode === 'pattern' ? 'pattern' : 'rma'))
const view = useLoad(
  () => api(tab.value === 'rma' ? '/reports' : '/pattern-reports', { query: { page: 1, size: 30 } }).then((res) => ({ tab: tab.value, items: res.items || [] })),
  tab,
)
const search = ref('')
const items = computed(() => {
  if (view.data.value?.tab !== tab.value) return []
  const q = search.value.trim().toLowerCase()
  return view.data.value.items.filter((r) => [r.rma_id, r.pattern_id, r.title, r.product, r.defect_type].filter(Boolean).join(' ').toLowerCase().includes(q))
})
const keyOf = (r) => (tab.value === 'rma' ? r.rma_id : `P${r.report_id}`)

const open = ref('')
const details = reactive({})
async function toggle(r) {
  const key = keyOf(r)
  open.value = open.value === key ? '' : key
  if (!open.value || details[key]?.content || tab.value !== 'rma') return
  details[key] = { loading: true }
  try {
    details[key] = { content: (await api(`/reports/${r.rma_id}`)).content }
  } catch (e) {
    details[key] = { error: e.message }
  }
}

const shareItem = ref(null)
function share(r) {
  shareItem.value = tab.value === 'rma'
    ? { kind: 'rma', id: r.rma_id, partNo: r.product, defectType: r.defect_type, summary: details[r.rma_id]?.content?.main_cause }
    : { kind: 'pattern', id: r.pattern_id, product: r.product, summary: r.title }
}
const askLink = (r) => ({ path: '/m/assistant', query: tab.value === 'rma' ? { rmaId: r.rma_id } : { patternId: r.pattern_id } })
</script>

<template>
  <div class="mx-auto max-w-xl space-y-3 p-4">
    <div class="grid grid-cols-2 gap-1 rounded-full border border-white/14 bg-white/[0.06] p-1">
      <button v-for="t in [['rma', '단건 RMA'], ['pattern', '불량 패턴']]" :key="t[0]" class="min-h-10 rounded-full text-[13px]" :class="tab === t[0] ? 'bg-white font-semibold text-[#1c1d22]' : 'text-[#b9becf]'" :aria-pressed="tab === t[0]" @click="open = ''; router.replace({ query: t[0] === 'pattern' ? { mode: 'pattern' } : {} })">{{ t[1] }}</button>
    </div>
    <label class="flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-4">
      <Search class="size-4 shrink-0 text-[#b9becf]" />
      <input v-model="search" type="search" placeholder="RMA·패턴 번호, 품번, 불량 유형" aria-label="보고서 검색" class="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#8d93a8]" />
    </label>
    <p class="text-[12px] text-[#9ba1b5]">보고서 생성·수정은 PC에서 해 주세요.</p>

    <MState :loading="view.loading.value" :error="view.error.value" :empty="!items.length" :empty-text="search ? '검색 조건에 맞는 보고서가 없습니다' : '만든 보고서가 없습니다'" @retry="view.reload">
      <ul class="space-y-2.5">
        <li v-for="r in items" :key="keyOf(r)" class="rounded-2xl border border-white/12 bg-[#0b0f1f]">
          <button class="w-full p-3.5 text-left" :aria-expanded="open === keyOf(r)" @click="toggle(r)">
            <template v-if="tab === 'rma'">
              <p class="text-[14.5px] font-semibold tabular">{{ r.rma_id }} <span class="text-[12px] font-normal" :class="r.reviewed ? 'text-emerald-300' : 'text-amber-200'">{{ r.reviewed ? '검토 완료' : '검토 전' }}</span></p>
              <p class="mt-1 text-[12px] text-[#b9becf]">{{ r.product }} · {{ r.defect_type }} · {{ fmtDateTime(r.generated_at) }}</p>
            </template>
            <template v-else>
              <p class="text-[14.5px] font-semibold">{{ r.title || `패턴 ${r.pattern_id}` }}</p>
              <p class="mt-1 text-[12px] text-[#b9becf]">{{ r.pattern_id }}<template v-if="r.product"> · {{ r.product }}</template> · {{ fmtDate(r.from) }} ~ {{ fmtDate(r.to) }}</p>
              <p class="mt-0.5 text-[11.5px] text-[#9ba1b5]">{{ fmtDateTime(r.generated_at) }} 생성</p>
            </template>
          </button>
          <div v-if="tab === 'rma' && open === r.rma_id" class="space-y-2.5 border-t border-white/10 p-3.5 text-[13px] leading-relaxed text-[#d7dce9]">
            <p v-if="details[r.rma_id]?.loading" class="animate-pulse">불러오는 중…</p>
            <p v-else-if="details[r.rma_id]?.error" class="text-red-200">{{ details[r.rma_id].error }}</p>
            <template v-else-if="details[r.rma_id]?.content">
              <p><b class="text-white">주요 원인</b><br />{{ details[r.rma_id].content.main_cause }}</p>
              <p><b class="text-white">품질 개선</b><br />{{ details[r.rma_id].content.quality_recommendation }}</p>
              <p><b class="text-white">고객 응대</b><br />{{ details[r.rma_id].content.cs_recommendation }}</p>
            </template>
            <RouterLink :to="`/m/rma/${r.rma_id}`" class="flex min-h-11 items-center justify-center rounded-full border border-white/18 text-[13px]">{{ r.rma_id }} 요약 보기</RouterLink>
          </div>
          <div class="grid grid-cols-2 gap-2 px-3.5 pb-3">
            <button class="flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/18 text-[12.5px]" @click="share(r)"><Share2 class="size-4" />부서 공유</button>
            <RouterLink :to="askLink(r)" class="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-white text-[12.5px] font-semibold text-[#1c1d22]"><Bot class="size-4" />AI 질문</RouterLink>
          </div>
        </li>
      </ul>
    </MState>
    <MobileHandoffSheet :open="!!shareItem" :item="shareItem" @close="shareItem = null" />
  </div>
</template>
