<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Badge from '@/components/ui/Badge.vue'
import MState from '@/components/mobile/MState.vue'
import { ACTION_ROLE, ACTION_STATUS, ACTION_STATUS_TONE } from '@/lib/actionLabels'
import { api, fmtDate } from '@/lib/api'
import { useLoad } from '@/lib/useLoad'

const route = useRoute()
const focus = computed(() => String(route.query.id || ''))
const view = useLoad(() => api('/recurrence/actions', { query: { size: 50 } }))
const items = computed(() => [...(view.data.value?.items || [])].sort((a, b) => (b.corrective_action_id === focus.value) - (a.corrective_action_id === focus.value)))
</script>

<template>
  <div class="mx-auto max-w-xl space-y-3 p-4">
    <MState :loading="view.loading.value" :error="view.error.value" :empty="!items.length" empty-text="등록된 대책이 없습니다" @retry="view.reload">
      <ul class="space-y-2.5">
        <li v-for="a in items" :key="a.corrective_action_id" class="rounded-2xl border bg-[#0b0f1f] p-3.5" :class="a.corrective_action_id === focus ? 'border-cyan-300/60' : 'border-white/12'">
          <div class="flex flex-wrap items-center gap-1.5"><Badge :tone="ACTION_STATUS_TONE[a.verification_status] || 'gray'">{{ ACTION_STATUS[a.verification_status] || a.verification_status }}</Badge><span class="text-[12px] text-[#b9becf]">{{ ACTION_ROLE[a.action_role] || a.action_role }}</span></div>
          <p class="mt-1.5 text-[14px]">{{ a.description }}</p>
          <p class="mt-1 text-[12px] text-[#b9becf]">{{ a.investigation_title }} · {{ a.owner_dept }}</p>
          <p class="mt-1 text-[12px] text-[#9ba1b5]">{{ a.implemented_at ? `시행 ${fmtDate(a.implemented_at)}` : `기한 ${fmtDate(a.due_at)}` }}</p>
          <p v-if="a.recurrence_count" class="mt-1 text-[12.5px] font-semibold text-rose-300">재발 {{ a.recurrence_count }}건</p>
        </li>
      </ul>
    </MState>
  </div>
</template>
