<script setup>
import { computed } from 'vue'
import { formatAnswer } from '@/lib/answerFormat'

// 어시스턴트 답변: 결론 한 줄 → 문장별 목록 → 다음 확인 안내. RMA 번호는 누르면 그 건 요약으로 간다
const props = defineProps({ text: { type: String, default: '' } })
const f = computed(() => formatAnswer(props.text))
</script>

<template>
  <div class="rounded-[18px] rounded-tl-md border border-white/14 bg-[#0d1020] px-4 py-3.5 text-[14px] leading-[1.6]">
    <p v-if="f.lead" class="border-l-2 border-cyan-300 pl-3 text-[15px] font-semibold leading-[1.55] text-white">
      <template v-for="(k, i) in f.lead" :key="i"><RouterLink v-if="k.t === 'rma'" :to="`/m/rma/${k.v}`" class="whitespace-nowrap rounded bg-cyan-400/15 px-1 text-cyan-100 underline-offset-2 active:bg-cyan-400/30">{{ k.v }}</RouterLink><span v-else-if="k.t === 'code'" class="whitespace-nowrap rounded bg-white/10 px-1 font-mono text-[0.9em]">{{ k.v }}</span><span v-else :class="k.t === 'num' ? 'text-cyan-200' : ''" :title="k.title">{{ k.v }}</span></template>
    </p>
    <ul v-for="(g, gi) in f.groups" :key="gi" class="mt-3 space-y-1.5 text-[#d7dce9]" :class="gi && 'border-t border-white/8 pt-3'">
      <li v-for="(s, si) in g" :key="si" class="flex gap-2">
        <span class="mt-[0.6em] size-1 shrink-0 rounded-full bg-[#8d93a8]" aria-hidden="true" />
        <span class="min-w-0 break-words">
          <template v-for="(k, i) in s" :key="i"><RouterLink v-if="k.t === 'rma'" :to="`/m/rma/${k.v}`" class="whitespace-nowrap rounded bg-cyan-400/15 px-1 font-semibold text-cyan-100 active:bg-cyan-400/30">{{ k.v }}</RouterLink><span v-else-if="k.t === 'code'" class="whitespace-nowrap rounded bg-white/10 px-1 font-mono text-[0.9em] text-white">{{ k.v }}</span><b v-else-if="k.t === 'num'" class="whitespace-nowrap font-semibold text-white tabular" :title="k.title">{{ k.v }}</b><span v-else-if="k.t === 'date'" class="whitespace-nowrap text-white tabular">{{ k.v }}</span><template v-else>{{ k.v }}</template></template>
        </span>
      </li>
    </ul>
    <p v-if="f.tip" class="mt-3 rounded-xl bg-white/[0.05] px-3 py-2 text-[12.5px] leading-relaxed text-[#b9becf]">
      <span class="mr-1 font-semibold text-[#d7dce9]">다음 확인</span><template v-for="(k, i) in f.tip" :key="i"><RouterLink v-if="k.t === 'rma'" :to="`/m/rma/${k.v}`" class="text-cyan-200 underline">{{ k.v }}</RouterLink><template v-else>{{ k.v }}</template></template>
    </p>
  </div>
</template>
