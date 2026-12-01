<script setup>
import { computed } from 'vue'

// large: 로그인 등 큰 자리, xl: 그보다 더 크게 (로그인 화면 위쪽)
const props = defineProps({ large: Boolean, xl: Boolean })
const size = computed(() => (props.xl ? 'xl' : props.large ? 'lg' : 'md'))
const GAP = { md: 'gap-3', lg: 'gap-4', xl: 'gap-5' }
const SK = { md: 'h-7', lg: 'h-9', xl: 'h-12' }
const BAR = { md: 'h-5', lg: 'h-7', xl: 'h-10' }
const WORD = { md: 'text-[19px]', lg: 'text-[24px]', xl: 'text-[34px]' }
const SUB = { md: 'text-[9.5px]', lg: 'text-[9.5px]', xl: 'text-[12px]' }
</script>

<template>
  <!-- SK 로고 | E!ffect 워드마크 (로고 원본: public/brand/sk-logo.png). 로고가 둘로 보이지 않게 E 사각 마크는 쓰지 않는다 -->
  <span class="flex items-center whitespace-nowrap" :class="GAP[size]">
    <img src="/brand/sk-logo.png" alt="SK" :class="SK[size]" class="w-auto shrink-0" />
    <span :class="BAR[size]" class="w-px bg-[#d9dce1]" aria-hidden="true" />
    <span class="leading-none">
      <span :class="WORD[size]" class="block font-bold tracking-[-0.8px] text-[#111]">E<span class="text-primary">!</span>ffect</span>
      <small :class="SUB[size]" class="mt-1.5 block font-medium tracking-[1.4px] text-[#8b919c]">RMA INTELLIGENCE</small>
    </span>
  </span>
</template>
