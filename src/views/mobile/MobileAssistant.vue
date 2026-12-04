<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUp } from 'lucide-vue-next'
import MAnswer from '@/components/mobile/MAnswer.vue'
import { api } from '@/lib/api'
import { askAssistant, assistantError } from '@/lib/assistant'
import { loadRooms, mobileChat, rememberRoom } from '@/lib/mobileChat'
import { auth } from '@/lib/state'
import { actionLabel, allowedActions } from '@/lib/uiActions'

// 웹 에이전트 패널과 같은 요청(lib/assistant)을 쓴다. 휴대폰에서는 대화가 가려지지 않게 화면 이동을 버튼으로만 제안한다
const route = useRoute()
const router = useRouter()
const isCs = computed(() => auth.user?.role === 'CS')
loadRooms()

const scope = computed(() => {
  if (route.query.rmaId) return { type: 'RMA', id: String(route.query.rmaId) }
  if (route.query.patternId && !isCs.value) return { type: 'PATTERN', id: String(route.query.patternId) }
  return null
})
const key = computed(() => (scope.value ? `${scope.value.type}:${scope.value.id}` : 'GENERAL'))
const room = computed(() => (mobileChat.rooms[key.value] ||= { scope: scope.value, threadId: null, messages: [], loaded: false }))
const roomLink = (s) => ({ path: '/m/assistant', query: s ? (s.type === 'RMA' ? { rmaId: s.id } : { patternId: s.id }) : { general: 1 } })

// 웹 화면 경로를 함께 보낸다: AI가 기간·필터 요청을 어느 화면에 적용할지 정한다
const page = computed(() => {
  if (scope.value?.type === 'RMA') return `/rmas/${scope.value.id}/case`
  if (scope.value?.type === 'PATTERN') return '/quality/patterns'
  return isCs.value ? '/cs/dashboard' : '/quality/dashboard'
})

const quick = computed(() => {
  const sc = scope.value
  if (!sc || sc.type === 'GENERAL') {
    if (isCs.value) {
      return [
        { label: 'RMA 처리 절차 · 기준 안내', text: 'PCB 반품 접수 후 표준 처리 절차와 고객 안내 기준을 요약해 줘.' },
        { label: '주요 불량 유형별 대응 가이드', text: '자주 발생하는 PCB 불량 유형별 기본 고객 안내 포인트를 정리해 줘.' },
        { label: '보증 · 재발 판정 기준', text: '사내 품질 기준에서 재발 판정과 보상 처리 기준이 어떻게 되나요?' },
      ]
    }
    return [
      { label: 'PCB 주요 불량 원인 · 공정 기준', text: '주요 PCB 불량 유형별 핵심 발생 공정과 사내 품질 관리 기준을 요약해 줘.' },
      { label: '재발 판정 · 대책 검증 기준', text: '시정 대책 시행 후 재발 여부와 대책 효과를 판정하는 기준을 설명해 줘.' },
      { label: '검출 유출 방지 점검 포인트', text: 'AOI·X-Ray 등 공정 검사에서 불량 유출을 막기 위한 핵심 점검 항목을 알려줘.' },
    ]
  }
  if (sc.type === 'PATTERN') {
    return [
      { label: '핵심 원인·추이 분석', text: `불량 패턴 ${sc.id}의 핵심 발생 원인과 최근 발생 추이를 요약해 줘.` },
      { label: '영향 설비·Lot 정리', text: `이 패턴에 연결된 주요 설비와 영향 Lot, 시정 조치 현황을 알려줘.` },
      { label: '검출 유출 원인', text: `이 패턴에서 검출이 누락된 원인과 보완 포인트를 설명해 줘.` },
    ]
  }
  if (isCs.value) {
    return [
      { label: '진행 상태·고객 안내', text: `${sc.id}의 현재 진행 상태와 고객에게 보낼 안내 내용을 정리해 줘.` },
      { label: '유사 사례 처리 이력', text: `${sc.id}와 비슷한 과거 사례는 어떻게 처리했는지 알려줘.` },
      { label: '권장 처리방안', text: `이 건의 권장 처리방안과 예상 소요일을 알려줘.` },
    ]
  }
  return [
    { label: '1순위 원인·핵심 근거', text: `${sc.id}의 1순위 유력 원인과 공정·설비 핵심 근거를 설명해 줘.` },
    { label: '유사 사례 · 당시 대책', text: `비슷한 과거 사례와 당시 적용했던 개선 대책을 알려줘.` },
    { label: '영향 Lot · 재발 여부', text: `영향 받은 생산 Lot과 재발 판정 여부를 정리해 줘.` },
  ]
})

const heroWords = ['무엇을', '분석해', '드릴까요?']
const subWords = ['PCB', '반품', '이력과', '사내', '품질', '기준을', '바탕으로', '즉시', '답변합니다.']
const revealed = ref(false)

// 바로 고를 수 있는 최근 RMA·패턴 (대화한 적이 없어도 칩으로 보인다)
const recent = ref([])
async function loadRecent() {
  const [rmas, patterns] = await Promise.all([
    api('/rmas', { query: { size: 6 } }).catch(() => null),
    isCs.value ? null : api('/patterns').catch(() => null),
  ])
  recent.value = [
    ...(rmas?.items || []).map((r) => ({ type: 'RMA', id: r.rma_id })),
    ...(patterns?.patterns || []).slice(0, 4).map((p) => ({ type: 'PATTERN', id: p.pattern_id })),
  ]
}
const chips = computed(() => {
  const map = new Map()
  for (const [k, r] of Object.entries(mobileChat.rooms)) if (k !== 'GENERAL' && (r.saved || r.messages.length || k === key.value)) map.set(k, r.scope)
  for (const sc of recent.value) map.set(`${sc.type}:${sc.id}`, map.get(`${sc.type}:${sc.id}`) || sc)
  return [...map.entries()]
})

const scroller = ref(null)
const scroll = () => nextTick(() => scroller.value && (scroller.value.scrollTop = scroller.value.scrollHeight))

async function restore() {
  const r = room.value
  mobileChat.last = key.value
  if (!r.scope || r.loaded || r.messages.length) return scroll()
  r.loaded = true
  try {
    const res = await api('/chat/threads', { query: { scope_type: r.scope.type, scope_id: r.scope.id } })
    if (!res?.thread_id || r.messages.length) return
    r.threadId = res.thread_id
    r.messages = (res.messages || []).map((m) => ({ role: m.role === 'user' ? 'user' : 'bot', text: m.text, evidence: m.evidence || [], suggestions: m.suggestions || [], actions: [] }))
    scroll()
  } catch {
    r.loaded = false // 다음에 열 때 다시 시도
  }
}
watch(key, restore)
onMounted(() => {
  loadRecent()
  requestAnimationFrame(() => (revealed.value = true))
  // 탭으로 들어오면 마지막 대화를 이어 보인다
  const last = mobileChat.rooms[mobileChat.last]
  if (!Object.keys(route.query).length && last?.scope) router.replace(roomLink(last.scope))
  else restore()
})

const input = ref('')
const busy = ref(false)
async function send(raw) {
  const text = String(raw).trim()
  if (!text || busy.value) return
  const r = room.value
  r.messages.push({ role: 'user', text })
  r.messages.push({ role: 'bot', text: '', loading: true, evidence: [], suggestions: [], actions: [] })
  const msg = r.messages.at(-1)
  busy.value = true
  rememberRoom(key.value, r.scope, text)
  scroll()
  try {
    const { res, sameScope } = await askAssistant(text, { scope: r.scope, threadId: r.threadId, page: page.value })
    if (sameScope && res.thread_id) r.threadId = res.thread_id
    msg.text = res.answer
    msg.evidence = res.evidence || []
    msg.suggestions = res.suggestions || []
    msg.actions = allowedActions(res.actions, auth.user?.role)
  } catch (e) {
    msg.error = assistantError(e)
    msg.retry = text
  } finally {
    msg.loading = false
    busy.value = false
    scroll()
  }
}
function submit() {
  const t = input.value
  if (!t.trim() || busy.value) return
  input.value = ''
  send(t)
}
function suggest(s) {
  if (s.task === 'start_analysis' && scope.value?.type === 'RMA') router.push(`/m/rma/${scope.value.id}`)
  else if (s.task === 'ask' && s.label) send(s.label)
}
const usable = (s) => (s.task === 'ask' && s.label) || (s.task === 'start_analysis' && scope.value?.type === 'RMA')
// 근거 라벨이 'RMA-09582 (2026-12-04 접수)'처럼 번호를 또 적으면 번호를 빼고 괄호 안만 보인다
const evLabel = (e) => String(e.label || '').replace(e.rma_id, '').trim().replace(/^\((.*)\)$/, '$1')
const chip = 'min-h-10 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-3 text-left text-[12.5px] text-cyan-100'
</script>

<template>
  <div class="flex h-full flex-col">
    <div class="flex shrink-0 gap-1.5 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]">
      <RouterLink :to="roomLink(null)" replace class="flex min-h-10 shrink-0 items-center rounded-full border px-3.5 text-[12.5px]" :class="key === 'GENERAL' ? 'border-white bg-white font-semibold text-[#1c1d22]' : 'border-white/15 text-[#b9becf]'">전체</RouterLink>
      <RouterLink v-for="[k, sc] in chips" :key="k" :to="roomLink(sc)" replace class="flex min-h-10 shrink-0 items-center rounded-full border px-3.5 text-[12.5px]" :class="key === k ? 'border-white bg-white font-semibold text-[#1c1d22]' : 'border-white/15 text-[#b9becf]'">{{ sc.type === 'PATTERN' ? `패턴 ${sc.id}` : sc.id }}</RouterLink>
    </div>

    <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-4 pb-3" aria-live="polite">
      <div v-if="!room.messages.length" class="mx-auto max-w-xl space-y-2 pt-4">
        <div class="flex flex-col items-center pb-3 text-center">
          <div class="mb-3 size-[112px] overflow-hidden rounded-full border border-white/15 bg-[#070a14] shadow-[0_0_38px_rgba(56,189,248,0.22)] transition-all duration-700" :class="revealed ? 'scale-100 opacity-100' : 'scale-90 opacity-0'">
            <video src="/mobile.mp4" autoplay loop muted playsinline preload="auto" class="size-full object-cover" aria-hidden="true" />
          </div>
          <p class="rounded-full border border-white/16 bg-white/8 px-3.5 py-1 text-[11.5px] text-[#b9becf]">{{ scope ? `${scope.id} 분석 준비됨` : '범용 PCB 품질·CS 어시스턴트' }}</p>
          <h2 class="mt-3 text-[27px] font-medium leading-tight">
            <span v-for="(w, i) in heroWords" :key="w" class="mr-[0.26em] inline-block transition-all duration-700" :class="revealed ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'" :style="{ transitionDelay: `${200 + i * 85}ms` }">{{ w }}</span>
          </h2>
          <p class="mt-2 max-w-xs text-[13px] leading-relaxed text-[#b9becf]">
            <span v-for="(w, i) in subWords" :key="i" class="mr-[0.24em] inline-block transition-all duration-500" :class="revealed ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'" :style="{ transitionDelay: `${460 + i * 24}ms` }">{{ w }}</span>
          </p>
        </div>
        <button v-for="q in quick" :key="q.label" class="block min-h-12 w-full rounded-2xl border border-white/14 bg-white/[0.07] px-4 py-3 text-left text-[13.5px]" @click="send(q.text)">{{ q.label }}</button>
        <p class="pt-1 text-[12px] text-[#9ba1b5]">RMA 번호를 적으면 그 건을 기준으로 답합니다.</p>
      </div>
      <div v-else class="mx-auto flex max-w-xl flex-col gap-3 pt-1">
        <template v-for="(m, i) in room.messages" :key="i">
          <p v-if="m.role === 'user'" class="ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-md bg-white px-4 py-2.5 text-[14px] text-[#1c1d22]">{{ m.text }}</p>
          <div v-else class="space-y-2">
            <p v-if="m.loading" role="status" class="animate-pulse text-[13px] text-[#b9becf]">근거를 찾고 답변을 만드는 중…</p>
            <div v-else-if="m.error" role="alert" class="rounded-2xl border border-red-400/30 bg-red-950/60 px-4 py-3 text-[13.5px] text-red-100">
              {{ m.error }}
              <button v-if="m.retry" class="ml-2 min-h-9 underline" @click="send(m.retry)">다시 질문</button>
            </div>
            <template v-else>
              <MAnswer :text="m.text" />
              <div v-if="m.actions.length" class="flex flex-wrap gap-1.5">
                <button v-for="(a, n) in m.actions" :key="n" class="min-h-11 rounded-full bg-white px-4 text-[13px] font-semibold text-[#1c1d22]" @click="router.push({ path: a.path, query: a.query })">{{ actionLabel(a) }} →</button>
              </div>
              <div v-if="m.suggestions.some(usable)" class="flex flex-wrap gap-1.5">
                <button v-for="(s, n) in m.suggestions.filter(usable)" :key="n" :class="chip" @click="suggest(s)">{{ s.label || '분석 화면 보기' }}</button>
              </div>
              <p v-if="m.evidence.length" class="pt-1 text-[11.5px] text-[#9ba1b5]">근거 {{ m.evidence.length }}건</p>
              <div v-if="m.evidence.length" class="flex flex-wrap gap-1.5">
                <template v-for="(e, n) in m.evidence" :key="n">
                  <RouterLink v-if="e.rma_id" :to="`/m/rma/${e.rma_id}`" class="flex min-h-10 max-w-full items-center gap-1.5 rounded-full border border-white/18 px-3 text-[12px]"><b>{{ e.rma_id }}</b><span v-if="evLabel(e)" class="truncate text-[#b9becf]">{{ evLabel(e) }}</span></RouterLink>
                  <span v-else class="flex min-h-8 max-w-full items-center rounded-full border border-white/12 px-3 text-[12px] text-[#b9becf]"><span class="truncate">기준 · {{ e.label }}</span></span>
                </template>
              </div>
            </template>
          </div>
        </template>
      </div>
    </div>

    <form class="shrink-0 px-4 pb-2.5 pt-1" @submit.prevent="submit">
      <div class="mx-auto flex h-13 max-w-xl items-center rounded-full border border-white/18 bg-[#111527] pl-4 pr-1">
        <input v-model="input" enterkeyhint="send" :placeholder="scope ? `${scope.id}에 대해 질문` : '질문을 입력하세요'" aria-label="질문 입력" class="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#8d93a8]" />
        <button type="submit" :disabled="busy || !input.trim()" aria-label="질문 전송" class="grid size-11 shrink-0 place-items-center rounded-full bg-white text-[#1c1d22] disabled:opacity-35"><ArrowUp class="size-5" /></button>
      </div>
    </form>
  </div>
</template>
