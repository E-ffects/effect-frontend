<script setup>
import { computed, ref, watch } from 'vue'
import { Mail } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import CsMailModal from '@/components/case/CsMailModal.vue'
import { api } from '@/lib/api'
import { toast } from '@/lib/state'
import { CS_STATUS, REPLY_MODE, pick } from '@/lib/caseLabels'

// 고객대응관리자 OUTPUT 1차 회신 (Spring_API_v6 4-7): 목록 카드 → 회신 작성 팝업 → 발송·기업형 수신 미리보기
// 처리방안과 2차 회신은 원인 확정 뒤에 열린다 (CsFollowUp)
const props = defineProps({ rma: Object, analysis: Object })
const emit = defineEmits(['changed'])

const drafts = computed(() => props.analysis?.result?.drafts || {})
const replyMode = computed(() => drafts.value.reply_mode || null)
const needsInfo = computed(() => props.rma.intake_state === 'NEEDS_INFO')
const stageLabel = computed(() => (needsInfo.value ? '고객 재질의' : '1차 회신'))
const defaultSubject = computed(() => {
  const pn = props.rma?.reported_part_no ? ` (${props.rma.reported_part_no})` : ''
  return needsInfo.value
    ? `[E!ffect RMA] ${props.rma.rma_id}${pn} 불량 확인을 위한 추가 정보 요청`
    : `[E!ffect RMA] ${props.rma.rma_id}${pn} 불량 접수 안내 및 1차 회신`
})

const modalOpen = ref(false)
const text = ref('')
const source = computed(() => (needsInfo.value ? 'AI_DRAFT' : text.value === (drafts.value.customer_reply || '') ? 'AI_DRAFT' : 'AI_DRAFT_EDITED'))
watch(() => [drafts.value.customer_reply, props.rma.follow_up_questions], () => {
  if (text.value) return
  text.value = needsInfo.value ? (props.rma.follow_up_questions || []).join('\n') : drafts.value.customer_reply || ''
}, { immediate: true })

async function record(snap) {
  try {
    await api(`/rmas/${props.rma.rma_id}/communications`, {
      method: 'POST',
      body: {
        message_text: (snap?.body || text.value).trim(),
        source: source.value,
        analysis_id: props.analysis?.analysis_id || null,
        stage: needsInfo.value ? 'REQUERY' : 'FIRST_REPLY',
      },
    })
    toast({ title: '회신을 기록했습니다', tone: 'green' })
    emit('changed')
    return true
  } catch (e) {
    toast({ title: e.message, tone: 'red' })
    return false
  }
}

const closed = computed(() => props.rma.cs_status === 'CLOSED')
</script>

<template>
  <section class="rounded-[14px] border bg-card p-5 shadow-card">
    <div class="flex flex-wrap items-start gap-3">
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="text-[15px] font-bold">{{ stageLabel }}</h3>
          <Badge :tone="pick(CS_STATUS, rma.cs_status).tone">{{ pick(CS_STATUS, rma.cs_status).label }}</Badge>
          <Badge v-if="replyMode" :tone="pick(REPLY_MODE, replyMode).tone">{{ pick(REPLY_MODE, replyMode).label }}</Badge>
          <span class="text-xs text-muted-foreground">{{ source === 'AI_DRAFT' ? 'AI 초안 준비됨' : '수정됨' }}</span>
        </div>
        <p class="mt-2 truncate text-xs font-semibold text-[#2b303a]">{{ defaultSubject }}</p>
        <p class="mt-1 line-clamp-2 text-sm leading-relaxed text-[#4a505c]">
          {{ text.trim() || '회신 초안이 준비되면 여기서 확인하고 메일을 작성할 수 있습니다.' }}
        </p>
      </div>
      <Button size="sm" class="shrink-0" @click="modalOpen = true">
        <Mail class="size-3.5" />회신 작성
      </Button>
    </div>

    <CsMailModal
      v-model:open="modalOpen"
      v-model:body="text"
      :rma="rma"
      :stage-label="stageLabel"
      :default-subject="defaultSubject"
      :source-label="source === 'AI_DRAFT' ? 'AI 초안 그대로' : '수정됨'"
      :on-send="record"
    />
  </section>
</template>
