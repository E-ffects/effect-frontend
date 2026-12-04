import { reactive } from 'vue'
import { auth } from './state'

// 모바일 어시스턴트 대화: 범위(범용·RMA·패턴)별로 남는다. 질문한 RMA·패턴 목록은 사용자별로 브라우저에 저장하고
// 대화 내용은 다시 열 때 서버(/chat/threads)에서 불러온다
export const mobileChat = reactive({ rooms: {}, last: 'GENERAL', owner: null })

const storageKey = () => `rma.mobile.threads.${auth.user?.id || auth.user?.email || 'anon'}`
function saved() {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey()) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function loadRooms() {
  if (mobileChat.owner === storageKey()) return
  resetMobileChat()
  mobileChat.owner = storageKey()
  for (const s of saved()) {
    if (!s.key || !s.id || (auth.user?.role === 'CS' && s.type !== 'RMA')) continue
    mobileChat.rooms[s.key] = { scope: { type: s.type, id: s.id }, threadId: null, messages: [], loaded: false, saved: true }
  }
}

export function rememberRoom(key, scope, lastText) {
  if (!scope) return
  mobileChat.rooms[key].saved = true
  const entry = { key, type: scope.type, id: scope.id, label: scope.type === 'PATTERN' ? `패턴 ${scope.id}` : scope.id, preview: String(lastText || '').replace(/\s+/g, ' ').slice(0, 42), count: mobileChat.rooms[key].messages.length }
  try {
    localStorage.setItem(storageKey(), JSON.stringify([entry, ...saved().filter((x) => x.key !== key)].slice(0, 30)))
  } catch {
    /* 저장 공간을 못 쓰면 이번 접속 동안만 남는다 */
  }
}

export function resetMobileChat() {
  mobileChat.rooms = {}
  mobileChat.last = 'GENERAL'
  mobileChat.owner = null
}
