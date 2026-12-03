<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, Bot, CheckCircle2, CornerDownRight, Lock, MessageCircle, PauseCircle, Pin, RefreshCw, Send, Sparkles, SquarePen, Undo2, X } from 'lucide-vue-next'
import Button from './ui/Button.vue'
import StreamBubble from './StreamBubble.vue'
import RmaSphere from './RmaSphere.vue'
import { S, animate, clamp, settled, snap, step, stop, vSpringIn } from '@/lib/spring'
import { api, referenceDate } from '@/lib/api'
import { fetchAnalysis, fetchProgress, fetchSimilar } from '@/lib/agent'
import { agentPanel, aiState, auth, chatContext, setAgentPanelOpen } from '@/lib/state'
import { actionLabel, applyActions, suggestedActions } from '@/lib/uiActions'

// 오른쪽 에이전트 패널: 현재 보고 있는 RMA(chatContext.rmaId)를 기준으로 작업을 요청한다.
// 화면 전환은 기존 라우트를 그대로 쓴다: 접수 /cs/intake, 사례 열기 /rmas?open=<RMA_ID>
const route = useRoute()
const router = useRouter()
const isCs = computed(() => auth.user?.role === 'CS')
// 현재 화면(라우트 파라미터·쿼리 + chatContext)에서 개별 RMA와 불량 패턴을 자동으로 감지
const target = computed(() => {
  const fromParam = route.params.rmaId ? String(route.params.rmaId) : null
  const fromOpen = route.query.open ? String(route.query.open) : null
  const fromReport = route.path === '/quality/reports' && route.query.mode !== 'pattern' && route.query.rmaId ? String(route.query.rmaId) : null
  return fromParam || fromOpen || fromReport || chatContext.rmaId || null
})
const patternTarget = computed(() => {
  if (isCs.value || !route.path.startsWith('/quality/patterns')) return null
  return chatContext.patternId || (route.query.patternId ? String(route.query.patternId) : null)
})
const activeScope = computed(() => {
  if (patternTarget.value) {
    return {
      type: 'PATTERN',
      id: patternTarget.value,
      ...(chatContext.patternFrom ? { from: chatContext.patternFrom } : {}),
      ...(chatContext.patternTo ? { to: chatContext.patternTo } : {}),
    }
  }
  if (target.value) return { type: 'RMA', id: target.value }
  return null
})
const activeScopeKey = computed(() => (activeScope.value ? `${activeScope.value.type}:${activeScope.value.id}` : ''))
const currentThreadId = ref(null)
const thread = computed(() => agentPanel.thread)
const scroller = ref(null)
const busy = ref(false)

// 제안 문구: 지금 보는 화면에 맞춰 3개 안팎. 누르면 그 문장을 질문으로 보낸 것처럼 실행한다.
// - key가 있는 것은 run()이 처리 (RMA·패턴 범위: 챗봇 답변, 유사 사례·분석 요약 카드)
// - to가 있는 것은 그 화면으로 이동하고 reply를 답한다 (범위가 없는 화면은 챗봇이 답할 수 없다: 범위 = RMA·패턴)
const suggestions = computed(() => {
  // 1) 불량 패턴 분석 화면에서 패턴을 고른 상태
  if (activeScope.value?.type === 'PATTERN') {
    return [
      { key: 'pattern_detail', label: '이 패턴의 원인, 유출 요인, 추이를 설명해줘' },
      { key: 'pattern_actions', label: '영향 설비·Lot과 시정 조치를 정리해줘' },
    ]
  }
  // 2) 개별 RMA 화면
  if (activeScope.value?.type === 'RMA') {
    return [
      { key: 'rma_explain', needsTarget: true, label: isCs.value ? '이 RMA의 증상과 진행 상태를 알려줘' : '이 RMA의 원인 후보와 근거를 설명해줘' },
      { key: 'similar', needsTarget: true, label: '비슷한 과거 사례를 찾아줘' },
      { key: 'analysis', needsTarget: true, label: isCs.value ? '고객 응대 방안을 요약해줘' : '분석 결과와 승인 상태를 요약해줘' },
    ]
  }
  // 3) 그 외 화면: 화면마다 다른 제안 (같은 문장을 다른 화면에서 다시 쓰지 않는다) → 관련 화면으로 안내
  const path = route.path
  const go = (label, to, reply) => ({ label, to, reply })
  const OPENED = (name, more) => `${name} 화면을 열었습니다.${more ? ` ${more}` : ''}`
  const bySet = isCs.value
    ? {
        '/cs/dashboard': [
          go('새 반품을 접수하고 싶어', { path: '/cs/intake', query: { from: 'agent' } }, '접수 화면을 열었습니다. 저장하면 새 RMA 상세로 이동하고, 여기에 분석 진행 상태를 보여 드립니다.'),
          go('회신 후 답이 없는 건을 확인하고 싶어', '/rmas', OPENED('RMA 조회', '사례를 열면 진행 상태와 고객 안내 사항을 정리해 드립니다.')),
          go('오래 걸리는 건부터 확인하고 싶어', { path: '/rmas', query: { overDays: '5' } }, OPENED('경과일 5일 초과 RMA 조회', '사례를 열면 지연 사유와 처리방안을 물어볼 수 있습니다.')),
        ],
        '/cs/intake': [
          go('접수 전에 비슷한 기존 사례가 있는지 보고 싶어', '/rmas', OPENED('RMA 조회', '같은 고객이나 제품으로 찾아보세요.')),
          go('방금 접수한 건의 진행 상태를 보고 싶어', '/rmas', OPENED('RMA 조회', '가장 최근 접수 건을 열면 분석 진행 상태가 보입니다.')),
          go('접수를 마치고 대시보드로 돌아가고 싶어', '/cs/dashboard', '대시보드를 열었습니다.'),
        ],
        '/rmas': [
          go('접수한 지 3일 넘은 건만 보고 싶어', { path: '/rmas', query: { overDays: '3' } }, OPENED('경과일 3일 초과 RMA 조회', '조건은 표 위쪽에서 바꿀 수 있습니다.')),
          go('새 반품 접수 화면으로 가고 싶어', { path: '/cs/intake', query: { from: 'agent' } }, '접수 화면을 열었습니다.'),
          go('처리 현황을 한눈에 보고 싶어', '/cs/dashboard', '대시보드를 열었습니다.'),
        ],
      }
    : {
        '/quality/dashboard': [
          go('오늘 먼저 처리할 승인 건이 뭐야?', '/quality/approvals', OPENED('원인 판정', 'L3 판정 대기 건부터 확인하세요. 사례를 열면 원인 후보와 근거를 물어볼 수 있습니다.')),
          go('반복 불량이 많은 제품을 패턴에서 보고 싶어', '/quality/patterns', OPENED('불량 패턴 분석', '패턴을 선택하면 원인·유출·추이를 설명해 드립니다.')),
          go('새로 들어온 알림을 확인하고 싶어', { path: '/quality/recurrence', query: { tab: '전체' } }, OPENED('알림 및 재발 관리', '')),
        ],
        '/rmas': [
          go('접수한 지 7일 넘은 RMA만 보고 싶어', { path: '/rmas', query: { overDays: '7' } }, OPENED('경과일 7일 초과 RMA 조회', '조건은 표 위쪽에서 바꿀 수 있습니다.')),
          go('재발이 의심되는 RMA를 따로 보고 싶어', { path: '/rmas', query: { recurrence: 'RECURRENCE' } }, OPENED('재발 의심 RMA 조회', '재발 필터가 적용된 목록입니다.')),
          go('이 RMA들을 AI 보고서로 정리하고 싶어', '/quality/reports', OPENED('AI 보고서', 'RMA를 하나 골라 보고서를 만들 수 있습니다.')),
        ],
        '/quality/approvals': [
          go('승인 대기 건의 근거 사례를 RMA에서 확인하고 싶어', '/rmas', OPENED('RMA 조회', '사례를 열면 원인 후보와 유사 사례를 물어볼 수 있습니다.')),
          go('같은 원인이 반복되는지 패턴으로 확인하고 싶어', '/quality/patterns', OPENED('불량 패턴 분석', '')),
          go('판정한 내용을 보고서로 남기고 싶어', '/quality/reports', OPENED('AI 보고서', '')),
        ],
        '/quality/patterns': [
          go('이 패턴이 의심되는 RMA 목록을 열어줘', '/rmas', OPENED('RMA 조회', '')),
          go('패턴 분석 보고서를 만들어줘', { path: '/quality/reports', query: { mode: 'pattern' } }, OPENED('패턴 보고서', '')),
          go('이 패턴이 다시 나타났는지 확인하고 싶어', '/quality/recurrence', OPENED('알림 및 재발 관리', '')),
        ],
        '/quality/recurrence': [
          go('즐겨찾기한 알림만 보고 싶어', { path: '/quality/recurrence', query: { tab: '즐겨찾기' } }, '즐겨찾기 탭을 열었습니다.'),
          go('재발한 건의 원래 사례를 찾고 싶어', '/rmas', OPENED('RMA 조회', '')),
          go('재발 원인을 패턴 단위로 보고 싶어', '/quality/patterns', OPENED('불량 패턴 분석', '')),
        ],
        '/quality/reports': [
          go('RMA 한 건을 골라 보고서를 만들고 싶어', '/rmas', OPENED('RMA 조회', '사례를 열고 보고서를 만들 수 있습니다.')),
          go('패턴 단위 보고서를 보고 싶어', { path: '/quality/reports', query: { mode: 'pattern' } }, OPENED('패턴 보고서', '')),
          go('보고서에 쓸 근거 사례를 찾고 싶어', '/quality/approvals', OPENED('원인 판정', '확정된 판정 건을 근거로 쓸 수 있습니다.')),
        ],
      }
  return bySet[path] || []
})

function push(msg) {
  // fresh: 이 화면에서 방금 생긴 메시지 → 올라오며 나타나고, 답변은 단어 단위로 흐른다 (다 나오면 false)
  agentPanel.thread.push({ id: Date.now() + Math.random(), fresh: true, ...msg })
  scroll()
  const added = agentPanel.thread.at(-1)
  // 화면을 옮겨 패널이 다시 그려져도 등장 움직임이 반복되지 않게. 기다리던 답은 도착하면 그대로 흐른다
  setTimeout(() => (added.fresh = false), 1500)
  return added
}

function scroll() {
  nextTick(() => scroller.value && (scroller.value.scrollTop = scroller.value.scrollHeight))
}

const openRma = (id) => router.push(`/rmas/${id}/case`)

async function run(t) {
  if (busy.value || (t.needsTarget && !target.value)) return
  if (t.to) {
    push({ role: 'user', text: t.label })
    router.push(t.to)
    push({ role: 'bot', kind: 'text', text: t.reply })
    return
  }
  if (t.key === 'rma_explain') {
    const prompt = isCs.value
      ? `${target.value}의 접수 증상, 현재 진행 상태, 고객 처리방안 제안 및 회신 안내 사항을 알기 쉽게 정리해 줘.`
      : `${target.value}의 증상, 1·2순위 원인 후보와 공정·설비·Lot 핵심 근거, 재발 여부 및 QA 승인 상태를 상세히 설명해 줘.`
    return sendText(prompt, t.label)
  }
  if (t.key === 'pattern_detail') {
    return sendText(
      `불량 패턴 ${activeScope.value.id}의 핵심 발생 원인, 검출 유출 요인, 발생 추이와 주요 근거 사례를 상세히 분석해 줘.`,
      t.label,
    )
  }
  if (t.key === 'pattern_actions') {
    return sendText(
      `불량 패턴 ${activeScope.value.id}에 연결된 주요 영향 설비와 생산 Lot, 현재 진행 중인 시정 조치 및 검증 현황을 정리해 줘.`,
      t.label,
    )
  }

  push({ role: 'user', text: t.label })
  const rmaId = target.value
  const msg = push({ role: 'bot', kind: t.key, rmaId, loading: true })
  busy.value = true
  try {
    if (t.key === 'similar') {
      msg.items = await fetchSimilar(rmaId)
      msg.view = isCs.value ? 'cs' : 'quality'
    } else {
      if (route.path !== `/rmas/${rmaId}/case`) openRma(rmaId)
      msg.result = await fetchAnalysis(rmaId, isCs.value)
    }
  } catch (e) {
    msg.error = e.message
  } finally {
    msg.loading = false
    busy.value = false
    scroll()
  }
}

// 접수 화면이 저장에 성공하면 IntakeView가 agentPanel.intake 를 채운다 → 진행 상태 카드
watch(
  () => agentPanel.intake,
  async (res) => {
    if (!res) return
    agentPanel.intake = null
    const msg = push({ role: 'bot', kind: 'progress', rmaId: res.rma_id, loading: true, source: res })
    await refreshProgress(msg)
  },
)

async function refreshProgress(msg) {
  msg.loading = true
  msg.steps = await fetchProgress(msg.source)
  msg.loading = false
  scroll()
}

// 로그아웃 시에만 대화 내역을 비운다. 페이지를 이동하거나 AI가 화면을 옮겨줘도 진행 중인 대화 이력은 유지한다.
let threadSeq = 0
watch(
  () => auth.token,
  (token) => {
    if (!token) {
      currentThreadId.value = null
      agentPanel.thread = []
    }
  },
)
watch(
  [activeScopeKey, () => auth.token],
  async ([key, token]) => {
    const seq = ++threadSeq
    currentThreadId.value = null
    if (!key || !token || !activeScope.value) return
    const { type, id } = activeScope.value
    try {
      const res = await api('/chat/threads', { query: { scope_type: type, scope_id: id } })
      if (seq !== threadSeq) return
      if (res?.thread_id) {
        currentThreadId.value = res.thread_id
        // 첫 진입(새로고침 등)으로 대화창이 비어 있을 때만 이전 스레드를 복원한다
        if (!agentPanel.thread.length) {
          agentPanel.thread = (res.messages || []).map((m, idx) => ({
            id: `${res.thread_id}-${idx}`,
            role: m.role === 'user' ? 'user' : 'bot',
            kind: 'chat',
            text: m.text,
            status: m.status,
            evidence: Array.isArray(m.evidence) ? m.evidence : [],
            suggestions: Array.isArray(m.suggestions) ? m.suggestions : [],
            fresh: false,
          }))
          scroll()
        }
      }
    } catch {
      /* 스레드 조회 실패 시 기존 대화 유지 */
    }
  },
  { immediate: true },
)

// 자유 입력: Spring POST /api/chat (scope + thread_id) 연동
const input = ref('')
const inputEl = ref(null)

// 빈 대화 화면의 RMA 구체를 누르면: 점이 RMA 글자로 모인 뒤 대화를 연다 (인사가 흐르고 입력칸에 커서)
function startChat() {
  const name = auth.user?.name || '담당자'
  const sc = activeScope.value
  const about = sc
    ? sc.type === 'PATTERN'
      ? `선택된 불량 패턴 ${sc.id}의 주요 원인, 영향 설비·Lot, 시정 조치를 물어보세요.`
      : `열려 있는 ${sc.id}의 원인 후보, 비슷한 과거 사례, 처리 이력을 물어보세요.`
    : '왼쪽에서 RMA를 열면 그 사례를 기준으로 답합니다. 원인 후보, 비슷한 과거 사례, 처리 이력을 물어보세요.'
  push({ role: 'bot', kind: 'text', text: `${name}님, 무엇을 도와드릴까요? ${about}` })
  nextTick(() => inputEl.value?.focus())
}

function handleSuggestion(s) {
  if (s?.task === 'start_analysis' && target.value) {
    router.push(`/rmas/${target.value}/case`)
    return
  }
  if (s?.task === 'ask' && s.label) {
    sendText(s.label)
  }
}

async function sendText(text, displayLabel = null, quote = null) {
  const clean = text.trim()
  if (!clean || busy.value) return
  push({ role: 'user', text: displayLabel || clean, ...(quote ? { quote } : {}) })
  const msg = push({ role: 'bot', kind: 'chat', loading: true })
  busy.value = true
  try {
    // 메시지에 특정 RMA 번호(RMA-XXXXX)가 있으면 어느 페이지에서나 해당 RMA 컨텍스트로 바로 조회
    const mentionedRma = clean.toUpperCase().match(/\b(RMA-\d{4,6})\b/)?.[1] || null
    const scope = mentionedRma ? { type: 'RMA', id: mentionedRma } : activeScope.value || { type: 'GENERAL' }
    const sameScopeAsThread = !mentionedRma || (activeScope.value?.type === 'RMA' && activeScope.value?.id === mentionedRma)
    const body = {
      message: clean,
      scope,
      page: route.path,
      today: referenceDate.value, // 데이터 기준일(/meta). "지난달" 같은 말을 이 날짜로 계산한다
      ...(sameScopeAsThread && currentThreadId.value ? { thread_id: currentThreadId.value } : {}),
    }
    const before = route.fullPath
    const res = await api('/chat', { method: 'POST', body })
    if (sameScopeAsThread && res?.thread_id) currentThreadId.value = res.thread_id
    if (applyActions(router, res.actions, auth.user?.role)) msg.undo = before
    msg.actionButtons = suggestedActions(res.actions, auth.user?.role)
    msg.text = res.answer
    msg.status = res.status
    msg.evidence = res.evidence || []
    msg.suggestions = res.suggestions || []
  } catch (e) {
    msg.error = e.status === 503 ? 'AI 일시 불가' : e.status === 429 ? '잠시 후 다시 질문해 주세요' : e.message
  } finally {
    msg.loading = false
    busy.value = false
    scroll()
  }
}

function resizeInput() {
  const el = inputEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 112)}px`
}

function onEnter(e) {
  if (e.isComposing || e.keyCode === 229) return // 한글 IME 조합 중 Enter 무시
  if (e.shiftKey) return // Shift+Enter → 줄바꿈
  e.preventDefault()
  send()
}

const quotedText = ref('')
const launcherEl = ref(null)
const pinned = ref((() => {
  try {
    return localStorage.getItem('rma.agent.pinned') === '1'
  } catch {
    return false
  }
})())
function togglePin() {
  pinned.value = !pinned.value
  try {
    localStorage.setItem('rma.agent.pinned', pinned.value ? '1' : '0')
  } catch {
    /* ignore */
  }
}
let lastPointerInPopup = false
let hadDragSelection = false

async function send() {
  const text = input.value.trim()
  if (!text || busy.value) return
  const quote = quotedText.value
  input.value = ''
  quotedText.value = ''
  nextTick(resizeInput)
  if (quote) {
    return sendText(`선택한 내용: "${quote}"\n\n질문: ${text}`, text, quote)
  }
  return sendText(text)
}

function onDocPointerDown(e) {
  const t = e.target
  lastPointerInPopup = t instanceof Node && Boolean(popup.value?.contains(t))
}

function onSelectionChange() {
  if (!agentPanel.open || !auth.token) return
  const sel = window.getSelection()
  const raw = sel?.toString()?.replace(/\s+/g, ' ').trim() || ''
  if (raw.length < 2) {
    // 챗봇 내부(입력창)를 눌러 포커스가 이동한 경우는 인용 유지, 바깥에서 드래그 해제하면 즉각 제거
    if (!lastPointerInPopup) quotedText.value = ''
    return
  }
  const anchor = sel?.anchorNode
  if (anchor && (popup.value?.contains(anchor) || launcherEl.value?.contains(anchor))) return
  const el = anchor?.nodeType === 3 ? anchor.parentElement : anchor
  if (el?.closest?.('input, textarea, [contenteditable="true"]')) return
  quotedText.value = raw.slice(0, 400)
  hadDragSelection = true
}

function onDocClick(e) {
  const t = e.target
  const inPopup = t instanceof Node && popup.value?.contains(t)
  const inLauncher = t instanceof Node && launcherEl.value?.contains(t)
  if (agentPanel.open && !inPopup && !inLauncher) {
    if (hadDragSelection) {
      hadDragSelection = false
      return
    }
    if (!pinned.value) setAgentPanelOpen(false)
  }
}

const stepIcon = { done: CheckCircle2, hold: PauseCircle }

// 팝업 열기·닫기: 스프링 하나(320 28)로 오른쪽 아래 런처에서 올라오며 나타나고, 닫을 때는 같은 스프링으로 되돌아간다.
// - 팝업은 런처 쪽을 기준으로 0.94배에서 1배로 커지며 16px 올라온다
// - 런처 아이콘은 말풍선이 돌며 X로 바뀐다
// 움직임 줄이기면 스프링이 튕김 없이 바로 멈춘다 (lib/spring.js)
const popup = ref(null)
const chatIcon = ref(null)
const closeIcon = ref(null)
const P = S(agentPanel.open ? 1 : 0, 320, 28)

const popupMotion = {
  frame(dt) {
    step(P, dt)
  },
  render() {
    if (!popup.value) return
    const o = clamp(P.x, 0, 1)
    popup.value.style.opacity = o.toFixed(3)
    popup.value.style.transform = `translateY(${((1 - P.x) * 16).toFixed(2)}px) scale(${(0.94 + 0.06 * P.x).toFixed(4)})`
    popup.value.style.visibility = P.x < 0.005 && !agentPanel.open ? 'hidden' : 'visible'
    chatIcon.value.style.opacity = (1 - o).toFixed(3)
    chatIcon.value.style.transform = `rotate(${(-90 * o).toFixed(2)}deg) scale(${(1 - 0.4 * o).toFixed(3)})`
    closeIcon.value.style.opacity = o.toFixed(3)
    closeIcon.value.style.transform = `rotate(${(90 * (1 - o)).toFixed(2)}deg) scale(${(0.6 + 0.4 * o).toFixed(3)})`
  },
  idle: () => settled(P),
}

watch(
  () => agentPanel.open,
  (o) => {
    P.t = o ? 1 : 0
    animate(popupMotion)
    if (o) nextTick(() => inputEl.value?.focus())
    else quotedText.value = ''
  },
)

// 새 대화: 화면의 대화만 비운다. 다음 질문은 thread_id 없이 가서 새 스레드가 된다
function newChat() {
  if (busy.value) return
  agentPanel.thread = []
  currentThreadId.value = null
}

onMounted(() => {
  snap(P)
  popupMotion.render()
  document.addEventListener('pointerdown', onDocPointerDown, true)
  document.addEventListener('selectionchange', onSelectionChange)
  document.addEventListener('click', onDocClick)
})
onBeforeUnmount(() => {
  stop(popupMotion)
  document.removeEventListener('pointerdown', onDocPointerDown, true)
  document.removeEventListener('selectionchange', onSelectionChange)
  document.removeEventListener('click', onDocClick)
})
</script>

<template>
  <!-- 오른쪽 아래 플로팅 팝업: 런처를 누르면 위로 열린다. 본문 폭은 건드리지 않는다 -->
  <section
    ref="popup"
    :inert="!agentPanel.open"
    :class="agentPanel.open ? '' : 'invisible opacity-0'"
    class="fixed bottom-[88px] right-6 z-40 flex h-[min(612px,calc(100dvh-7.5rem))] w-[380px] max-w-[calc(100vw-1.5rem)] origin-bottom-right flex-col overflow-hidden rounded-2xl bg-card shadow-[0_12px_32px_rgba(32,35,43,0.18),0_2px_8px_rgba(32,35,43,0.08)] max-sm:right-3"
    role="dialog"
    aria-label="RMA AI 어시스턴트"
    @keydown.esc="setAgentPanelOpen(false)"
  >
    <div class="flex items-center gap-2 border-b px-4 py-3">
      <span class="grid size-7 place-items-center rounded-full bg-brand-soft text-primary"><Sparkles class="size-4" /></span>
      <p class="text-sm font-semibold">RMA AI 어시스턴트</p>
      <button
        type="button"
        :aria-pressed="pinned"
        :class="pinned ? 'bg-brand-soft text-primary' : 'text-[#4a505c] hover:bg-muted hover:text-foreground'"
        class="ml-auto grid size-7 cursor-pointer place-items-center rounded-lg transition-colors"
        :title="pinned ? '고정 해제 (바깥 클릭 시 닫힘)' : '패널 고정 (바깥 클릭 시 유지)'"
        :aria-label="pinned ? '고정 해제' : '패널 고정'"
        @click="togglePin"
      >
        <Pin class="size-4" :class="pinned ? 'fill-current' : ''" />
      </button>
      <button
        type="button"
        :disabled="busy || !thread.length"
        class="grid size-7 place-items-center rounded-lg text-[#4a505c] transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
        title="새 대화"
        aria-label="새 대화"
        @click="newChat"
      >
        <SquarePen class="size-4" />
      </button>
      <button
        type="button"
        class="grid size-7 place-items-center rounded-lg text-[#4a505c] transition-colors hover:bg-muted hover:text-foreground"
        title="닫기"
        aria-label="닫기"
        @click="setAgentPanelOpen(false)"
      >
        <X class="size-4" />
      </button>
    </div>

    <!-- 분석 대상 -->
    <div class="flex items-center gap-2 whitespace-nowrap border-b bg-muted/50 px-4 py-2 text-xs">
      <span class="text-muted-foreground">분석 대상</span>
      <span v-if="activeScope" class="tabular rounded-md border bg-card px-1.5 py-0.5 font-semibold">
        {{ activeScope.type === 'PATTERN' ? `패턴 ${activeScope.id}` : activeScope.id }}
      </span>
      <span v-else class="text-muted-foreground">범용 (RMA·패턴 선택 시 상세 분석)</span>
      <span class="ml-auto rounded-[5px] bg-brand-soft px-1.5 py-0.5 font-semibold text-primary">{{ isCs ? 'CS 권한' : 'QA 권한' }}</span>
    </div>

    <!-- 결과 -->
    <div ref="scroller" class="flex-1 space-y-3 overflow-y-auto p-4">
      <!-- 빈 대화: 숨 쉬는 RMA 구체. 누르면 글자로 모인 뒤 대화가 열린다 -->
      <div v-if="!thread.length" class="flex min-h-full flex-col items-center justify-center pb-6">
        <div class="h-[150px] w-full">
          <RmaSphere word="RMA" @activate="startChat" />
        </div>
        <p class="mt-1 text-[15px] font-bold">안녕하세요, {{ auth.user?.name || '담당자' }}님.</p>
        <p class="mt-1 text-center text-[13px] leading-relaxed text-[#6b717d]">
          구체를 누르면 대화를 시작하고,<br />
          아래 제안을 누르면 바로 실행합니다.
        </p>
        <div class="mt-4 grid w-full gap-2">
          <button
            v-for="t in suggestions"
            :key="t.label"
            type="button"
            :disabled="busy || (t.needsTarget && !target)"
            class="rounded-2xl bg-primary/[0.07] px-4 py-2.5 text-left text-[13px] font-medium leading-snug text-foreground transition-colors hover:bg-primary/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45"
            @click="run(t)"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <template v-for="m in thread" :key="m.id">
        <div v-if="m.role === 'user'" v-spring-in="m.fresh ? { y: 14, scale: 0.92 } : null" class="flex justify-end">
          <div class="max-w-[85%] rounded-lg rounded-tr-sm bg-[#FF7A00]/35 px-3 py-1.5 text-sm text-foreground">
            <p v-if="m.quote" class="mb-1.5 line-clamp-2 border-l-2 border-primary/50 pl-2 text-[11.5px] leading-snug text-foreground/75">
              "{{ m.quote }}"
            </p>
            <div class="whitespace-pre-wrap break-words">{{ m.text }}</div>
          </div>
        </div>

        <div v-else v-spring-in="m.fresh ? { y: 14 } : null" class="flex gap-2">
          <span class="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-primary"><Bot class="size-4" /></span>
          <div class="min-w-0 flex-1 space-y-2">
            <!-- 자유 입력 답변은 말풍선이 "답변 준비 중"부터 이어서 흐른다. 그 밖의 작업은 준비 중 알약만 -->
            <StreamBubble v-if="m.loading && m.kind !== 'chat'" loading />
            <div v-else-if="m.error" class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{{ m.error }}</div>

            <!-- 일반 안내 / 자유 입력 답변 -->
            <template v-else-if="m.kind === 'text' || m.kind === 'chat'">
              <StreamBubble :text="m.text" :loading="m.loading" :streaming="m.fresh" @grow="scroll" @finished="m.fresh = false" />
              <div v-if="m.actionButtons?.length" class="flex flex-wrap gap-1.5">
                <Button
                  v-for="(act, idx) in m.actionButtons"
                  :key="idx"
                  variant="outline"
                  size="xs"
                  @click="m.undo = route.fullPath; router.push({ path: act.path, query: act.query })"
                >
                  <ArrowRight class="size-3" />{{ actionLabel(act) }}
                </Button>
              </div>
              <div v-if="m.suggestions?.length" class="flex flex-wrap gap-1.5">
                <Button
                  v-for="(s, idx) in m.suggestions"
                  :key="idx"
                  variant="outline"
                  size="xs"
                  @click="handleSuggestion(s)"
                >
                  <Sparkles class="size-3" />{{ s.label || s.task }}
                </Button>
              </div>
              <Button v-if="m.undo" variant="ghost" size="xs" @click="router.push(m.undo)"><Undo2 class="size-3.5" />이전 화면으로</Button>
              <div v-if="m.evidence?.length" class="rounded-lg border p-2">
                <p class="mb-1 text-[12px] font-medium text-muted-foreground">근거 자료</p>
                <template v-for="(ev, idx) in m.evidence" :key="ev.rma_id || `${ev.type}-${idx}`">
                  <button
                    v-if="ev.rma_id"
                    class="flex w-full items-center gap-2 rounded px-1 py-1 text-left text-xs hover:bg-muted"
                    @click="openRma(ev.rma_id)"
                  >
                    <span class="shrink-0 font-medium text-primary underline underline-offset-2">{{ ev.rma_id }}</span>
                    <span class="truncate text-muted-foreground">{{ ev.label || ev.action }}</span>
                  </button>
                  <div v-else class="flex w-full items-center gap-2 rounded px-1 py-1 text-left text-xs">
                    <span class="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10.5px] font-semibold text-[#4a505c]">기준 문서</span>
                    <span class="truncate text-muted-foreground">{{ ev.label }}</span>
                  </div>
                </template>
              </div>
            </template>

            <!-- 유사 사례: 결과는 남겨 두고 사례 ID를 누르면 왼쪽에서 연다 -->
            <template v-else-if="m.kind === 'similar'">
              <div class="rounded-lg rounded-tl-sm bg-muted px-3 py-2 text-sm leading-relaxed">
                <p v-if="m.items.length"><b>{{ m.rmaId }}</b>와 비슷한 과거 사례 <b>{{ m.items.length }}건</b>을 찾았습니다.</p>
                <p v-else><b>{{ m.rmaId }}</b>와 비슷한 과거 사례를 찾지 못했습니다.</p>
                <p v-if="m.items.length" class="text-[12px] text-[#4a5160]">ID를 누르면 왼쪽에서 상세가 열립니다</p>
              </div>
              <div v-if="m.items.length" class="rounded-lg border p-1.5">
                <p class="mx-1.5 mb-1 mt-0.5 text-[12px] font-medium text-muted-foreground">근거 RMA 및 조치 내역</p>
                <div
                  v-for="s in m.items"
                  :key="s.rma_id"
                  :class="route.query.open === s.rma_id ? 'bg-brand-soft' : 'hover:bg-muted'"
                  class="rounded-md px-2 py-2"
                >
                  <div class="flex items-center gap-2">
                    <button class="tabular text-[13px] font-bold text-primary underline underline-offset-2" @click="openRma(s.rma_id)">{{ s.rma_id }}</button>
                    <span class="tabular ml-auto text-[12px] text-muted-foreground">{{ s.claim_date }}</span>
                  </div>
                  <div class="mt-1.5 flex flex-wrap gap-1">
                    <span v-for="r in s.reasons" :key="r" class="rounded-[5px] border bg-card px-1.5 py-0.5 text-[11.5px] font-medium text-[#4a505c]">{{ r }}</span>
                  </div>
                  <p class="mt-1.5 text-[12.5px] leading-relaxed text-[#4a505c]">
                    당시 조치: <b class="text-foreground">{{ s.action || '기록 없음' }}</b><template v-if="s.result"> · 결과 {{ s.result }}</template>
                  </p>
                  <p v-if="s.root_cause" class="text-[12.5px] text-[#4a505c]">원인: <b class="text-foreground">{{ s.root_cause }}</b></p>
                </div>
              </div>
              <p v-if="m.view === 'cs' && m.items.length" class="flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[12px] text-muted-foreground">
                <Lock class="size-3.5" />원인 정보는 품질관리자 권한에서만 내려옵니다.
              </p>
            </template>

            <!-- 분석 결과 (역할별) -->
            <template v-else-if="m.kind === 'analysis'">
              <div class="rounded-lg rounded-tl-sm bg-muted px-3 py-2 text-sm leading-relaxed">
                <b>{{ m.rmaId }}</b> {{ m.result.view === 'cs' ? '고객 응대 기준' : '품질 분석 기준' }} 결과입니다. 왼쪽에 상세를 열었습니다.
              </div>
              <dl class="grid grid-cols-[76px_1fr] gap-x-2 gap-y-1.5 rounded-lg border px-3 py-2.5 text-[12.5px]">
                <dt class="text-muted-foreground">처리 상태</dt><dd class="font-semibold">{{ m.result.status }}</dd>
                <template v-for="[k, v] in m.result.rows" :key="k">
                  <dt class="text-muted-foreground">{{ k }}</dt><dd class="min-w-0 break-words font-semibold">{{ v }}</dd>
                </template>
              </dl>
              <div v-if="m.result.approvals.length" class="rounded-lg border border-[#f6d6bd] bg-sk-orange-soft px-3 py-2 text-[12.5px] text-[#7a3f12]">
                <p class="flex items-center gap-1.5 font-bold"><PauseCircle class="size-3.5" />승인 대기 {{ m.result.approvals.length }}건</p>
                <p class="mt-0.5">{{ m.result.approvals.join(', ') }} · 사람 승인이 필요합니다</p>
              </div>
              <div v-if="m.result.history?.length" class="rounded-lg border px-3 py-2 text-[12.5px]">
                <p class="mb-1 font-medium text-muted-foreground">최근 처리 이력</p>
                <p v-for="h in m.result.history" :key="h" class="truncate">{{ h }}</p>
              </div>
            </template>

            <!-- 접수 후 진행 상태 (서버 응답 기준) -->
            <template v-else-if="m.kind === 'progress'">
              <div class="rounded-lg rounded-tl-sm bg-muted px-3 py-2 text-sm leading-relaxed">
                <b>{{ m.rmaId }}</b> 접수를 저장했습니다. 분석 진행 상태입니다.
              </div>
              <ol class="rounded-lg border px-3 py-1">
                <li v-for="s in m.steps" :key="s.label" class="flex gap-2.5 border-b py-2 last:border-b-0">
                  <component :is="stepIcon[s.state]" v-if="stepIcon[s.state]" :class="s.state === 'done' ? 'text-emerald-600' : 'text-sk-orange'" class="mt-0.5 size-4 shrink-0" />
                  <span v-else-if="s.state === 'run'" class="mt-0.5 size-4 shrink-0 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  <span v-else class="mt-0.5 size-4 shrink-0 rounded-full border-2 border-input" />
                  <span class="min-w-0 text-[13px]">
                    <b class="block font-semibold leading-tight">{{ s.label }}</b>
                    <span class="text-[12px] text-muted-foreground">{{ s.desc }}</span>
                  </span>
                </li>
              </ol>
              <Button variant="ghost" size="xs" @click="refreshProgress(m)"><RefreshCw class="size-3.5" />상태 새로고침</Button>
            </template>
          </div>
        </div>
      </template>
    </div>

    <!-- 대화가 시작된 뒤에는 제안이 입력칸 위 한 줄로 줄어든다 -->
    <div v-if="thread.length" class="flex gap-1.5 overflow-x-auto border-t px-3 pb-1 pt-2.5 [scrollbar-width:none]">
      <button
        v-for="t in suggestions"
        :key="t.label"
        type="button"
        :disabled="busy || (t.needsTarget && !target)"
        class="shrink-0 whitespace-nowrap rounded-full bg-primary/[0.07] px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:bg-primary/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45"
        @click="run(t)"
      >
        {{ t.label }}
      </button>
    </div>
    <div v-if="quotedText" class="mx-3 mt-2 flex items-start gap-2 rounded-lg border bg-muted/60 px-2.5 py-2 text-xs text-muted-foreground">
      <CornerDownRight class="mt-0.5 size-3.5 shrink-0 text-primary" />
      <p class="line-clamp-2 min-w-0 flex-1 leading-relaxed text-foreground/85">"{{ quotedText }}"</p>
      <button type="button" class="shrink-0 cursor-pointer rounded p-0.5 hover:bg-muted hover:text-foreground" aria-label="인용 취소" @click="quotedText = ''">
        <X class="size-3.5" />
      </button>
    </div>
    <form class="flex items-end gap-2 p-3" :class="thread.length || quotedText ? '' : 'border-t'" @submit.prevent="send">
      <textarea
        ref="inputEl"
        v-model="input"
        rows="1"
        :disabled="busy || !aiState.available"
        :placeholder="aiState.available ? '질문을 입력하세요' : 'AI 일시 불가'"
        class="max-h-28 min-h-9 min-w-0 flex-1 resize-none overflow-y-auto rounded-md border px-3 py-1.5 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        @input="resizeInput"
        @keydown.enter="onEnter"
      />
      <Button type="submit" size="icon" class="shrink-0" :disabled="busy || !input.trim() || !aiState.available" aria-label="전송"><Send class="size-4" /></Button>
    </form>
  </section>

  <button
    ref="launcherEl"
    type="button"
    :aria-expanded="agentPanel.open"
    :class="agentPanel.open ? 'bg-card text-foreground' : 'bg-primary text-primary-foreground'"
    class="fixed bottom-6 right-6 z-40 grid size-14 place-items-center rounded-full shadow-[0_8px_20px_rgba(32,35,43,0.22),0_1px_4px_rgba(32,35,43,0.12)] transition-[background-color,color,transform] duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    :aria-label="agentPanel.open ? 'RMA AI 어시스턴트 닫기' : 'RMA AI 어시스턴트 열기'"
    @click="setAgentPanelOpen(!agentPanel.open)"
  >
    <span ref="chatIcon" class="absolute grid place-items-center"><MessageCircle class="size-6" /></span>
    <span ref="closeIcon" class="absolute grid place-items-center opacity-0"><X class="size-6" /></span>
  </button>
</template>
