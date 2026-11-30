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

// 대시보드 기간: URL from/to 유지, 기본 최근 N일 (baseDate 지정 시 해당 날짜 기준)
export function usePeriod(defaultDays = 30, baseDate = null) {
  const route = useRoute()
  const router = useRouter()
  const from = computed(() => route.query.from || daysAgo(defaultDays - 1, baseDate || referenceDate.value))
  const to = computed(() => route.query.to || daysAgo(0, baseDate || referenceDate.value))
  function apply(p) {
    router.replace({ query: { ...route.query, from: p.from, to: p.to } })
  }
  return { from, to, apply }
}
