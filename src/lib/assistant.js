// 어시스턴트 요청 (웹 에이전트 패널·모바일 어시스턴트 공용): Spring POST /api/chat
import { api, referenceDate } from './api'

// 메시지에 RMA 번호가 있으면 어느 화면에서나 그 RMA를 범위로 묻는다
export function mentionedRma(text) {
  return String(text).toUpperCase().match(/\b(RMA-\d{4,6})\b/)?.[1] || null
}

/** 응답과, 이 응답의 thread_id를 지금 화면의 대화 번호로 이어 써도 되는지(sameScope)를 돌려준다 */
export async function askAssistant(message, { scope, threadId, page }) {
  const rma = mentionedRma(message)
  const target = rma ? { type: 'RMA', id: rma } : scope || { type: 'GENERAL' }
  const sameScope = !rma || (scope?.type === 'RMA' && scope.id === rma)
  const body = {
    message,
    scope: target,
    page,
    today: referenceDate.value, // 데이터 기준일(/meta). "지난달" 같은 말을 이 날짜로 계산한다
    ...(sameScope && threadId ? { thread_id: threadId } : {}),
  }
  const res = await api('/chat', { method: 'POST', body })
  return { res, sameScope }
}

export function assistantError(e) {
  if (e.status === 503) return 'AI 일시 불가'
  if (e.status === 429) return '잠시 후 다시 질문해 주세요'
  return e.message
}
