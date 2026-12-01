import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, daysAgo, referenceDate } from './api'

const meta = ref(null)
let pending = null

// 제품·불량 유형 등 코드 목록 (한 번만 불러와 공유)
export function useMeta() {
  if (!meta.value && !pending) {
    pending = api('/meta')
      .then((data) => {
        if (data.reference_date) referenceDate.value = data.reference_date
        meta.value = data
      })
      .catch(() => null)
      .finally(() => (pending = null))
  }
  return meta
}

// 브라우저 기준 오늘 날짜 (YYYY-MM-DD)
export function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 대시보드 기간: URL from/to 유지, 기본 오늘 날짜 기준 최근 N일
// 조회 기간의 끝은 오늘까지다 (오늘 이후 데이터는 보지 않는다). URL에 미래 날짜가 와도 오늘로 맞춘다
export function usePeriod(defaultDays = 30, baseDate = null) {
  const route = useRoute()
  const router = useRouter()
  const today = () => baseDate || localToday()
  const to = computed(() => {
    const q = route.query.to
    return q && q <= today() ? q : daysAgo(0, today())
  })
  const from = computed(() => {
    const f = route.query.from || daysAgo(defaultDays - 1, today())
    return f > to.value ? to.value : f
  })
  function apply(p) {
    router.replace({ query: { ...route.query, from: p.from, to: p.to } })
  }
  return { from, to, apply }
}
