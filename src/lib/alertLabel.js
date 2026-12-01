// 알림 제목: RMA 알림은 RMA 번호만 보인다 ("RMA-08218 · PCB-SSD8H-E3 오픈(단선)" → "RMA-08218").
// RMA 번호가 없는 알림(패턴 등)은 원래 제목을 그대로 쓴다.
export function alertLabel(label) {
  const text = String(label ?? '')
  return text.match(/RMA-\d+/)?.[0] ?? text
}
