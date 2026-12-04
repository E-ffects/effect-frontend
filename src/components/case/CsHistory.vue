<script setup>
import { computed } from 'vue'
import Badge from '@/components/ui/Badge.vue'
import { fmtDateTime } from '@/lib/api'

// 기록한 회신 이력 (1차·2차 공통). 목록은 CaseView가 불러와 내려준다
// 라벨은 저장된 회신 단계(stage)를 쓴다. stage가 없는 예전 기록만 보낸 순서로 1차·2차·추가 회신을 추정한다
const props = defineProps({ items: { type: Array, default: () => [] } })

const STAGE = {
  FIRST_REPLY: { label: '1차 회신', tone: 'blue' },
  REQUERY: { label: '고객 재질의', tone: 'orange' },
  FOLLOW_UP: { label: '2차 회신', tone: 'green' },
}
const ORDER = ['1차 회신', '2차 회신']
const isInitialAutoReply = (m) =>
  !m.author_name && String(m.message_text || '').trim().startsWith('불량 통보를 접수했습니다.')

const rows = computed(() => {
  const sorted = [...props.items].sort((a, b) => String(a.sent_at).localeCompare(String(b.sent_at)))
  let n = 0
  let staged = false // 단계가 저장된 회신 뒤에 단계 없는 기록이 오면 순서로 1·2차를 붙이지 않는다
  return sorted.map((m) => {
    // author_role customer: 고객이 보낸 것, audience가 customer가 아니면 사내 공유(품질관리자에게만 보임)
    if (m.author_role === 'customer') return { ...m, label: '고객 회신', tone: 'gray', sender: m.author_name || '고객사' }
    if (m.audience && m.audience !== 'customer') return { ...m, label: `사내 · ${m.audience}`, tone: 'outline', sender: m.author_name || '담당자' }
    if (isInitialAutoReply(m)) return { ...m, label: '초기 자동 회신', tone: 'gray', sender: '시스템 자동 발송' }
    const sender = m.author_name || '담당자'
    if (STAGE[m.stage]) {
      staged = true
      return { ...m, ...STAGE[m.stage], sender }
    }
    const label = (!staged && ORDER[n++]) || '추가 회신'
    return { ...m, label, tone: label === '2차 회신' ? 'green' : 'blue', sender }
  })
})
</script>

<template>
  <section v-if="rows.length" class="rounded-[14px] border bg-card p-5">
    <h3 class="text-[15px] font-bold">회신 이력</h3>
    <ul class="mt-3 grid gap-3">
      <li v-for="m in rows" :key="m.message_id" class="text-xs">
        <p class="flex items-center gap-2 text-muted-foreground tabular">
          <Badge :tone="m.tone">{{ m.label }}</Badge>{{ fmtDateTime(m.sent_at) }} · {{ m.sender }}
        </p>
        <p class="mt-1 whitespace-pre-line text-[#3b404a]">{{ m.message_text }}</p>
      </li>
    </ul>
  </section>
</template>
