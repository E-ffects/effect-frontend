<script setup>
// 불러오는 중 · 실패 · 비어 있음. 내용이 있으면 기본 슬롯을 그린다
defineProps({ loading: Boolean, error: String, empty: Boolean, emptyText: { type: String, default: '해당하는 건이 없습니다' } })
defineEmits(['retry'])
</script>

<template>
  <div v-if="loading" role="status" class="space-y-2.5">
    <div v-for="i in 3" :key="i" class="h-20 animate-pulse rounded-2xl bg-white/[0.07]" />
    <span class="sr-only">불러오는 중</span>
  </div>
  <div v-else-if="error" role="alert" class="rounded-2xl border border-red-400/35 bg-red-500/10 p-4 text-sm text-red-100">
    <p>불러오지 못했습니다. {{ error }}</p>
    <button class="mt-3 min-h-11 rounded-full bg-white px-5 text-[13px] font-semibold text-[#1c1d22]" @click="$emit('retry')">다시 시도</button>
  </div>
  <p v-else-if="empty" class="rounded-2xl border border-dashed border-white/15 px-4 py-8 text-center text-[13px] text-[#b9becf]">{{ emptyText }}</p>
  <slot v-else />
</template>
