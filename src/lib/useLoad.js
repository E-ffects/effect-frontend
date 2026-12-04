import { ref, shallowRef, watch } from 'vue'

// 모바일 화면의 불러오기: 실패를 "0건"과 구분해 보여 줄 수 있게 오류를 따로 둔다
export function useLoad(fn, sources = () => null) {
  const data = shallowRef(null)
  const error = ref('')
  const loading = ref(true)
  let seq = 0
  async function reload() {
    const mine = ++seq
    loading.value = true
    error.value = ''
    try {
      const res = await fn()
      if (mine === seq) data.value = res
    } catch (e) {
      if (mine === seq) {
        data.value = null
        error.value = e.message || '불러오지 못했습니다'
      }
    } finally {
      if (mine === seq) loading.value = false
    }
  }
  watch(sources, reload, { immediate: true })
  return { data, error, loading, reload }
}
