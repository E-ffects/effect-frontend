<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, CheckCircle2, Copy, Eye, FileText, Mail, Send } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { fmtDate } from '@/lib/api'
import { auth, toast } from '@/lib/state'

const open = defineModel('open', { type: Boolean, default: false })
const body = defineModel('body', { type: String, default: '' })

const props = defineProps({
  rma: { type: Object, required: true },
  stageLabel: { type: String, default: '1차 회신' },
  defaultSubject: { type: String, default: '' },
  sourceLabel: { type: String, default: '' },
  closed: Boolean,
  drafting: Boolean,
  onSend: { type: Function, required: true },
  onReloadDraft: { type: Function, default: null },
})

function extractFromEmail(rawText) {
  if (!rawText) return ''
  const fromLine = String(rawText).match(/^From:\s*([^\r\n]+)/im)?.[1] || ''
  const email = (fromLine || String(rawText)).match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0]
  return email || ''
}

const view = ref('compose') // compose | preview | sent
const recipient = ref('')
const subject = ref('')
const sending = ref(false)
const sentAt = ref('')
const sentSnapshot = ref(null)

watch(open, (isOpen) => {
  if (!isOpen) return
  view.value = 'compose'
  if (!recipient.value) recipient.value = extractFromEmail(props.rma?.raw_text)
  if (!subject.value) subject.value = props.defaultSubject
})

watch(
  () => props.defaultSubject,
  (val) => {
    if (!subject.value && val) subject.value = val
  },
  { immediate: true },
)

const canSend = computed(() => !props.closed && recipient.value.trim().length > 0 && body.value.trim().length >= 10)
const customerName = computed(() => props.rma?.customer?.customer_name || props.rma?.customer_name || '고객사')
const senderName = computed(() => auth.user?.name || '고객대응 담당자')
const senderRole = computed(() => auth.user?.role_label || '고객대응관리자')

function nowLabel() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function copyBody() {
  if (!body.value.trim()) return
  await navigator.clipboard.writeText(body.value)
  toast({ title: '회신 문구를 복사했습니다', tone: 'green' })
}

async function handleSend() {
  if (!recipient.value.trim()) {
    toast({ title: '받는사람 이메일을 입력해 주세요', tone: 'red' })
    return
  }
  if (body.value.trim().length < 10) {
    toast({ title: '회신 내용을 10자 이상 입력해 주세요', tone: 'red' })
    return
  }
  sending.value = true
  try {
    const snap = {
      recipient: recipient.value.trim(),
      subject: subject.value.trim() || props.defaultSubject,
      body: body.value.trim(),
    }
    const ok = await props.onSend(snap)
    if (ok) {
      sentSnapshot.value = snap
      sentAt.value = nowLabel()
      view.value = 'sent'
    }
  } finally {
    sending.value = false
  }
}

const previewData = computed(() =>
  view.value === 'sent' && sentSnapshot.value
    ? sentSnapshot.value
    : {
        recipient: recipient.value.trim() || '(미입력)',
        subject: subject.value.trim() || props.defaultSubject,
        body: body.value.trim() || '(본문 없음)',
      },
)
</script>

<template>
  <Dialog v-model:open="open" width="max-w-3xl">
    <!-- 1단계: 네이버 메일 스타일 메일 작성 팝업 -->
    <template v-if="view === 'compose'">
      <div class="pr-6">
        <div class="flex flex-wrap items-center gap-2">
          <span class="grid size-7 place-items-center rounded-lg bg-brand-soft text-primary">
            <Mail class="size-4" aria-hidden="true" />
          </span>
          <h2 class="text-base font-bold">{{ stageLabel }} 메일 작성</h2>
          <Badge tone="outline" class="tabular">{{ rma.rma_id }}</Badge>
          <span v-if="sourceLabel" class="text-xs text-muted-foreground">· {{ sourceLabel }}</span>
        </div>

        <!-- 상단 메일 툴바 -->
        <div class="mt-3 flex flex-wrap items-center gap-2 border-y border-[#eef0f3] py-2.5">
          <Button size="sm" :loading="sending" :disabled="!canSend || sending" @click="handleSend">
            <Send class="size-3.5" />보내기
          </Button>
          <Button size="sm" variant="outline" :disabled="!body.trim()" @click="view = 'preview'">
            <Eye class="size-3.5" />미리보기
          </Button>
          <Button size="sm" variant="outline" :disabled="!body.trim()" @click="copyBody">
            <Copy class="size-3.5" />복사
          </Button>
          <Button
            v-if="onReloadDraft"
            size="sm"
            variant="ghost"
            class="ml-auto"
            :loading="drafting"
            :disabled="closed || drafting"
            @click="onReloadDraft"
          >
            <FileText class="size-3.5" />초안 다시 불러오기
          </Button>
        </div>

        <!-- 받는사람 / 제목 헤더 폼 -->
        <div class="divide-y divide-[#eef0f3] border-b border-[#eef0f3] text-sm">
          <div class="grid grid-cols-[88px_1fr] items-center gap-2 py-2">
            <label for="cs-mail-to" class="text-xs font-semibold text-[#4a505c]">
              받는사람 <span class="text-sk-orange">*</span>
            </label>
            <input
              id="cs-mail-to"
              v-model="recipient"
              type="email"
              :disabled="closed"
              placeholder="고객 담당자 이메일 입력 (예: quality@customer.co.kr)"
              class="h-8 w-full rounded-md border border-transparent bg-transparent px-2 text-sm placeholder:text-muted-foreground/70 hover:border-border focus:border-ring focus:bg-white focus:outline-none"
            />
          </div>
          <div class="grid grid-cols-[88px_1fr] items-center gap-2 py-2">
            <label for="cs-mail-subject" class="text-xs font-semibold text-[#4a505c]">제목</label>
            <input
              id="cs-mail-subject"
              v-model="subject"
              type="text"
              :disabled="closed"
              class="h-8 w-full rounded-md border border-transparent bg-transparent px-2 text-sm font-medium hover:border-border focus:border-ring focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <!-- 본문 에디터 -->
        <div class="mt-3">
          <textarea
            v-model="body"
            rows="9"
            :disabled="closed"
            aria-label="메일 본문"
            placeholder="회신 내용을 입력하거나 수정하세요."
            class="w-full resize-y rounded-lg border bg-white px-3.5 py-3 text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:bg-muted/50"
          />
          <div class="mt-2.5 rounded-lg bg-[#f8f9fa] px-3.5 py-2.5 text-xs leading-relaxed text-[#5f6673]">
            <p class="font-semibold text-[#2b303a]">{{ senderName }} 올림</p>
            <p>{{ senderRole }} · E!ffect CS Center (cs@effect-rma.com)</p>
          </div>
        </div>
      </div>
    </template>

    <!-- 2단계: 상대방 수신 화면 (기업형 HTML 이메일 미리보기 / 발송 완료 화면) -->
    <template v-else>
      <div class="pr-6">
        <div
          v-if="view === 'sent'"
          class="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-emerald-900"
        >
          <CheckCircle2 class="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
          <div class="min-w-0">
            <p class="text-sm font-bold">회신 발송 및 기록이 완료되었습니다</p>
            <p class="text-xs text-emerald-800/80">아래는 고객사 담당자가 메일함에서 수신하게 되는 기업형 HTML 이메일 화면입니다.</p>
          </div>
        </div>
        <div v-else class="mb-3 flex items-center gap-2">
          <Eye class="size-4 text-primary" aria-hidden="true" />
          <h2 class="text-base font-bold">수신 메일 미리보기</h2>
          <span class="text-xs text-muted-foreground">상대방 메일함에 표시되는 모습</span>
        </div>

        <!-- 수신 메일함 메타 헤더 -->
        <div class="mb-4 rounded-xl border bg-[#f8f9fa] px-4 py-3 text-xs">
          <dl class="grid grid-cols-[72px_1fr] gap-y-1.5">
            <dt class="font-semibold text-[#6b717d]">보낸사람</dt>
            <dd class="font-medium text-[#111]">E!ffect CS Center &lt;cs@effect-rma.com&gt;</dd>
            <dt class="font-semibold text-[#6b717d]">받는사람</dt>
            <dd class="font-medium text-[#111]">{{ previewData.recipient }}</dd>
            <dt class="font-semibold text-[#6b717d]">제목</dt>
            <dd class="font-bold text-[#111]">{{ previewData.subject }}</dd>
            <dt v-if="sentAt && view === 'sent'" class="font-semibold text-[#6b717d]">발송 시각</dt>
            <dd v-if="sentAt && view === 'sent'" class="text-[#4a505c] tabular">{{ sentAt }}</dd>
          </dl>
        </div>

        <!-- 600px 기업형 HTML 이메일 본문 -->
        <div class="mx-auto max-w-[600px] overflow-hidden rounded-xl border border-[#dce1e8] bg-white shadow-sm">
          <!-- 상단 네이비 브랜드 배너 -->
          <div class="flex items-center justify-between bg-[#1e293b] px-6 py-4 text-white">
            <div class="flex items-center gap-3">
              <img src="/brand/sk-logo.png" alt="SK" class="h-6 w-auto" />
              <span class="h-4 w-px bg-white/25" aria-hidden="true" />
              <span class="leading-none">
                <span class="block text-[17px] font-bold tracking-[-0.5px]">E<span class="text-[#ff4d6d]">!</span>ffect</span>
                <small class="mt-0.5 block text-[8.5px] tracking-[1.3px] text-white/80">RMA INTELLIGENCE</small>
              </span>
            </div>
            <span class="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">{{ stageLabel }}</span>
          </div>

          <!-- RMA 요약 정보 박스 -->
          <div class="border-b border-[#eef0f3] bg-[#f8f9fa] px-6 py-4">
            <p class="mb-2 text-[11px] font-bold tracking-wide text-[#5f6673]">RMA 접수 정보</p>
            <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <div class="flex gap-2">
                <dt class="w-16 shrink-0 text-[#6b717d]">RMA 번호</dt>
                <dd class="font-semibold text-[#111] tabular">{{ rma.rma_id }}</dd>
              </div>
              <div class="flex gap-2">
                <dt class="w-16 shrink-0 text-[#6b717d]">고객사</dt>
                <dd class="truncate font-medium text-[#111]">{{ customerName }}</dd>
              </div>
              <div class="flex gap-2">
                <dt class="w-16 shrink-0 text-[#6b717d]">제품 P/N</dt>
                <dd class="font-medium text-[#111] tabular">{{ rma.reported_part_no || '—' }}</dd>
              </div>
              <div class="flex gap-2">
                <dt class="w-16 shrink-0 text-[#6b717d]">Lot 번호</dt>
                <dd class="font-medium text-[#111] tabular">{{ rma.reported_lot_no || '—' }}</dd>
              </div>
              <div class="flex gap-2">
                <dt class="w-16 shrink-0 text-[#6b717d]">불량 증상</dt>
                <dd class="font-medium text-[#111]">{{ rma.symptom?.minor_name || '확인 중' }}</dd>
              </div>
              <div class="flex gap-2">
                <dt class="w-16 shrink-0 text-[#6b717d]">접수일</dt>
                <dd class="font-medium text-[#111] tabular">{{ fmtDate(rma.opened_at) }}</dd>
              </div>
            </dl>
          </div>

          <!-- 메일 본문 -->
          <div class="px-6 py-6 text-[14px] leading-[1.75] text-[#1f2430] whitespace-pre-line">
            {{ previewData.body }}
          </div>

          <!-- 기업 서명 푸터 -->
          <div class="border-t border-[#eef0f3] bg-[#f8f9fa] px-6 py-4 text-xs text-[#5f6673]">
            <p class="font-semibold text-[#1e293b]">{{ senderName }} · {{ senderRole }}</p>
            <p class="mt-0.5">E!ffect Customer Support Center · cs@effect-rma.com</p>
            <p class="mt-2 text-[11px] text-[#8b919c]">© 2026 E!ffect RMA Intelligence Workspace. 본 메일은 고객 불량 대응 안내를 위해 발송되었습니다.</p>
          </div>
        </div>
      </div>
    </template>

    <template v-if="view !== 'compose'" #footer>
      <template v-if="view === 'preview'">
        <Button size="sm" variant="outline" @click="view = 'compose'">
          <ArrowLeft class="size-3.5" />작성으로 돌아가기
        </Button>
        <Button size="sm" :loading="sending" :disabled="!canSend || sending" @click="handleSend">
          <Send class="size-3.5" />보내기
        </Button>
      </template>
      <template v-else>
        <Button size="sm" @click="open = false">확인</Button>
      </template>
    </template>
  </Dialog>
</template>
