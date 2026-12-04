// 어시스턴트 답변(줄글)을 화면용 구조로 나눈다. 글자는 바꾸지 않고 나누고 표시만 한다
// - 첫 문장: 결론(lead)
// - 나머지 문장: 문단별 목록(groups)
// - 마지막 문단이 "~해 보시면 좋아요" 같은 안내면 따로(tip)
// - 문장 안: RMA 번호(누르면 이동), 설비·공정 코드, 숫자+단위를 토큰으로 구분

const TOKEN = /(RMA-\d{4,6})|(\b[A-Z]{2,6}-\d{2,3}\b)|(\d{4}-\d{2}-\d{2}(?:\s*~\s*\d{4}-\d{2}-\d{2})?)|(\d[\d,]*(?:\.\d+)?\s?(?:건|개|%|원|일|시간|회|ppm|Lot))/g
const TIP = /(보시면 좋|해 보세요|해 보시|확인해 보|권장|추천)/

function wonShort(raw) {
  const n = Number(raw.replace(/[^\d.]/g, ''))
  if (n >= 100_000_000) return `약 ${(n / 100_000_000).toFixed(1)}억원`
  if (n >= 10_000_000) return `약 ${Math.round(n / 10_000).toLocaleString()}만원`
  return raw
}

export function tokenize(sentence) {
  const out = []
  let last = 0
  for (const m of sentence.matchAll(TOKEN)) {
    if (m.index > last) out.push({ t: 'text', v: sentence.slice(last, m.index) })
    const [all, rma, code, date, num] = m
    if (rma) out.push({ t: 'rma', v: rma })
    else if (code) out.push({ t: 'code', v: code })
    else if (date) out.push({ t: 'date', v: date })
    else if (num.endsWith('원')) out.push({ t: 'num', v: wonShort(num), title: num })
    else out.push({ t: 'num', v: num })
    last = m.index + all.length
  }
  if (last < sentence.length) out.push({ t: 'text', v: sentence.slice(last) })
  return out
}

// 마침표·물음표 뒤 공백에서 문장을 나눈다 (4.0σ 같은 소수점은 뒤에 공백이 없어 나뉘지 않는다)
const sentences = (p) => p.split(/(?<=[.!?。])\s+/).map((s) => s.trim()).filter(Boolean)

export function formatAnswer(text) {
  const paras = String(text || '').split(/\n+/).map((p) => p.trim()).filter(Boolean)
  if (!paras.length) return { lead: null, groups: [], tip: null }
  const tip = paras.length > 1 && TIP.test(paras.at(-1)) && sentences(paras.at(-1)).length <= 2 ? paras.pop() : null
  const [first, ...rest] = sentences(paras[0])
  const groups = [rest, ...paras.slice(1).map(sentences)].filter((g) => g.length).map((g) => g.map(tokenize))
  return { lead: tokenize(first), groups, tip: tip && tokenize(tip) }
}
