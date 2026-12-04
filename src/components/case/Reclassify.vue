<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { Pencil } from 'lucide-vue-next'
import Button from '@/components/ui/Button.vue'
import Select from '@/components/ui/Select.vue'
import { api, fmtDateTime } from '@/lib/api'
import { auth, toast } from '@/lib/state'
import { SYMPTOMS } from '@/lib/symptoms'

// 상세 불량 유형 재분류 (품질관리자): 소분류와 사유를 저장하면 그 유형으로 재분석한다. 접수 분류는 이력에 남는다
const props = defineProps({ rma: Object, running: Boolean })
const emit = defineEmits(['changed'])
const quality = computed(() => auth.user?.role === 'QUALITY')

const info = ref(null) // GET /classification. 못 불러오면 이력과 입력을 보이지 않는다
let seq = 0
async function load() {
  const mine = ++seq
  try {
    const res = await api(`/rmas/${props.rma.rma_id}/classification`)
    if (mine === seq) info.value = res
  } catch {
    if (mine === seq) info.value = null
  }
}
watch(() => props.rma.rma_id, () => {
  info.value = null
  editing.value = false
})
watch(() => [props.rma.rma_id, props.rma.symptom?.primary_label], load, { immediate: true })

const history = computed(() => [...(info.value?.history || [])].sort((a, b) => String(a.decided_at).localeCompare(String(b.decided_at))))

// 분류와 QA 판정이 끝났고 원인 판정 전인 접수만 바꿀 수 있다
const allowed = computed(
  () =>
    quality.value &&
    !!info.value &&
    !!props.rma.symptom?.primary_label &&
    !!props.rma.triage &&
    (!props.rma.intake_state || props.rma.intake_state === 'ACCEPTED') &&
    !['APPROVED', 'CONFIRMED'].includes(props.rma.approval_status),
)

const editing = ref(false)
const saving = ref(false)
const draft = reactive({ minor_code: '', reason: '' })
const options = computed(() => SYMPTOMS.filter((s) => s.code !== props.rma.symptom?.primary_label).map((s) => ({ value: s.code, label: `${s.major} › ${s.name}` })))
const ready = computed(() => !!draft.minor_code && !!draft.reason.trim())

function startEdit() {
  Object.assign(draft, { minor_code: '', reason: '' })
  editing.value = true
}
async function save() {
  if (!ready.value || saving.value) return
  saving.value = true
  try {
    const res = await api(`/rmas/${props.rma.rma_id}/classification`, { method: 'PUT', body: { minor_code: draft.minor_code, reason: draft.reason.trim() } })
    // 재분석 등록만 실패하면 분류는 저장되고 응답에 analysis가 없다
    if (res?.analysis) toast({ title: '분류를 수정했습니다. 다시 분석합니다', tone: 'green' })
    else toast({ title: '분류는 저장했지만 재분석을 시작하지 못했습니다', description: "'다시 분석'을 눌러 주세요.", tone: 'red', duration: 8000 })
    info.value = res
    editing.value = false
    emit('changed')
  } catch (e) {
    toast({ title: e.message, tone: 'red' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div v-if="history.length || allowed" class="mt-3 border-t pt-3">
    <div v-if="history.length" class="grid gap-2 text-xs">
      <p class="font-semibold">분류 이력</p>
      <p class="text-muted-foreground">접수 분류: {{ history[0].previous_name || info.intake_label }}</p>
      <ul class="grid gap-2">
        <li v-for="(h, i) in history" :key="i">
          <p>{{ h.previous_name || h.previous_code }} → <b class="font-semibold">{{ h.minor_name || h.minor_code }}</b></p>
          <p class="text-muted-foreground tabular">{{ h.decided_by }} · {{ fmtDateTime(h.decided_at) }}</p>
          <p class="whitespace-pre-line text-[#3b404a]">사유: {{ h.reason }}</p>
        </li>
      </ul>
    </div>

    <template v-if="allowed">
      <div v-if="!editing" class="flex items-center gap-2" :class="history.length && 'mt-3'">
        <p class="text-xs text-muted-foreground">{{ running ? '분석이 끝난 뒤 분류를 수정할 수 있습니다.' : '증상 분류가 틀리면 바꿔서 다시 분석합니다.' }}</p>
        <Button size="sm" variant="outline" class="ml-auto" :disabled="running" @click="startEdit"><Pencil class="size-3.5" />분류 수정</Button>
      </div>
      <form v-else class="grid gap-2.5" :class="history.length && 'mt-3'" @submit.prevent="save">
        <label class="grid gap-1 text-xs font-semibold">상세 불량 유형<Select v-model="draft.minor_code" :options="options" placeholder="소분류 선택" size="sm" class="w-full" /></label>
        <label class="grid gap-1 text-xs font-semibold">사유
          <textarea v-model="draft.reason" rows="2" required maxlength="500" class="resize-y rounded-md border bg-card px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50" />
        </label>
        <div class="flex justify-end gap-2">
          <Button size="sm" variant="ghost" :disabled="saving" @click="editing = false">취소</Button>
          <Button size="sm" type="submit" :loading="saving" :disabled="!ready || running">저장하고 다시 분석</Button>
        </div>
      </form>
    </template>
  </div>
</template>
