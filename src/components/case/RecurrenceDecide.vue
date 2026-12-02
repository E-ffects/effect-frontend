<script setup>
import { computed, nextTick, ref } from 'vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import { api } from '@/lib/api'
import { toast } from '@/lib/state'
import { RECURRENCE, pick } from '@/lib/caseLabels'

// 재발 여부 최초 확정 (품질관리자, POST /rmas/{id}/recurrence). 원인 승인·확인 뒤에 한다
// AI의 재발 판정(recurrence_check)은 참고만 하고, 확정은 사람이 한다
const props = defineProps({ rmaId: String, ai: Object })
const emit = defineEmits(['decided'])

const CHOICES = [
  { value: 'RECURRENCE', label: '재발' },
  { value: 'SPREAD_RECURRENCE', label: '확산형 재발' },
  { value: 'PRE_ACTION_PRODUCT', label: '조치 전 생산품' },
  { value: 'NEW', label: '신규' },
]
// AI recurrence_check.status와 같은 결론으로 보는 확정값 (백엔드와 동일 기준, 불일치 시 사유 필수)
const AI_MATCH = {
  RECURRENCE: ['RECURRENCE', 'SPREAD_RECURRENCE'],
  PRE_ACTION_PRODUCT: ['PRE_ACTION_PRODUCT'],
  NOT_APPLICABLE: ['NEW'],
  PENDING_CAUSE_REVIEW: [],
}
const aiLabel = computed(() => (props.ai?.status ? pick(RECURRENCE, props.ai.status).label : null))
const needsReason = (decision) => {
  const status = props.ai?.status
  if (!status || !(status in AI_MATCH)) return false
  return !AI_MATCH[status].includes(decision)
}

const saving = ref('')
const done = ref(null)
const pending = ref('')
const reason = ref('')
const reasonEl = ref(null)

async function pickChoice(decision) {
  if (saving.value) return
  if (needsReason(decision)) {
    pending.value = decision
    await nextTick()
    reasonEl.value?.focus()
    return
  }
  pending.value = ''
  reason.value = ''
  await submit(decision, '')
}

async function confirmWithReason() {
  if (!pending.value) return
  if (!reason.value.trim()) {
    toast({ title: 'AI 판정과 다른 값을 확정할 때는 사유를 입력해 주세요', tone: 'red' })
    reasonEl.value?.focus()
    return
  }
  await submit(pending.value, reason.value.trim())
}

function cancelPending() {
  pending.value = ''
  reason.value = ''
}

async function submit(decision, reasonText) {
  saving.value = decision
  try {
    const body = reasonText ? { decision, reason: reasonText } : { decision }
    const res = await api(`/rmas/${props.rmaId}/recurrence`, { method: 'POST', body })
    const matched =
      CHOICES.find((c) => c.value === res?.decision || c.label === res?.decision) ||
      CHOICES.find((c) => c.value === decision)
    done.value = {
      label: matched?.label || res?.decision || decision,
      by: res?.decided_by,
      reason: res?.reason || reasonText || '',
    }
    pending.value = ''
    reason.value = ''
    toast({ title: `재발 여부를 ‘${done.value.label}’로 확정했습니다`, tone: 'green' })
    emit('decided')
  } catch (e) {
    toast({ title: e.message, tone: 'red' })
  } finally {
    saving.value = ''
  }
}

const pendingLabel = computed(() => CHOICES.find((c) => c.value === pending.value)?.label || '')
</script>

<template>
  <section aria-label="재발 여부 확정" class="rounded-[14px] border bg-card shadow-card p-5">
    <header class="flex flex-wrap items-center gap-2">
      <h3 class="text-[15px] font-bold">재발 여부 확정</h3>
      <Badge v-if="aiLabel" tone="gray">AI 판정 {{ aiLabel }}</Badge>
      <Badge v-if="ai?.same_lot_followup" tone="yellow" title="같은 Lot에서 이미 반품이 접수된 동일 재발 사건의 후속 반품">동일 Lot 후속 반품</Badge>
      <span class="ml-auto text-xs text-muted-foreground">최초 확정은 한 번만 할 수 있습니다</span>
    </header>
    <div v-if="done" class="mt-3 text-sm">
      <p><b>{{ done.label }}</b>으로 확정했습니다<span v-if="done.by" class="text-muted-foreground"> · {{ done.by }}</span></p>
      <p v-if="done.reason" class="mt-1 text-xs text-muted-foreground">변경 사유: {{ done.reason }}</p>
    </div>
    <template v-else>
      <div class="mt-3 flex flex-wrap gap-2">
        <Button
          v-for="c in CHOICES"
          :key="c.value"
          size="sm"
          :variant="pending === c.value ? 'default' : 'outline'"
          :loading="saving === c.value"
          :disabled="!!saving"
          @click="pickChoice(c.value)"
        >
          {{ c.label }}
        </Button>
      </div>
      <form v-if="pending" class="mt-3 rounded-lg border bg-muted/40 p-3" @submit.prevent="confirmWithReason">
        <div class="flex items-center justify-between gap-2">
          <label class="block text-xs font-semibold text-[#3b404a]" for="recur-reason">
            AI 판정({{ aiLabel }})과 다르게 ‘{{ pendingLabel }}’로 확정하는 사유 <span class="text-sk-orange">*</span>
          </label>
          <span class="shrink-0 text-[11px] text-muted-foreground tabular">{{ reason.length }}/500</span>
        </div>
        <div class="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            id="recur-reason"
            ref="reasonEl"
            v-model="reason"
            type="text"
            maxlength="500"
            placeholder="예: 현장 확인 결과 대책 적용 전 생산된 Lot으로 확인됨"
            class="h-9 min-w-0 flex-1 rounded-md border bg-card px-2.5 text-sm placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
          <div class="flex shrink-0 items-center gap-1.5">
            <Button type="button" size="sm" variant="ghost" :disabled="!!saving" @click="cancelPending">취소</Button>
            <Button type="submit" size="sm" :loading="!!saving" :disabled="!reason.trim() || !!saving">확정</Button>
          </div>
        </div>
      </form>
    </template>
  </section>
</template>
