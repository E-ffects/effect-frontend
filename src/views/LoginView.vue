<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight } from 'lucide-vue-next'
import AuthLayout from '@/components/AuthLayout.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import { api } from '@/lib/api'
import { homePath, setSession } from '@/lib/state'

const route = useRoute()
const router = useRouter()
const username = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const ready = computed(() => username.value.trim() && password.value)

async function submit() {
  if (!ready.value || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const { token, user } = await api('/auth/login', { method: 'POST', body: { username: username.value.trim(), password: password.value } })
    setSession(token, user)
    const redirect = route.query.redirect
    router.replace(typeof redirect === 'string' && redirect.startsWith('/') ? redirect : homePath(user))
  } catch (e) {
    error.value = e.status >= 500 || e.status === 0 ? '잠시 후 다시 시도하세요' : e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthLayout>
      <h2 class="text-balance text-center font-display text-[38px] font-semibold leading-[1.2] tracking-[-0.02em]">워크스페이스 로그인</h2>
      <p class="mb-10 mt-4 text-center text-[14.5px] leading-relaxed text-[#5f6673]">RMA와 고객불만 데이터를 한눈에 확인하세요.</p>
      <form class="space-y-5" @submit.prevent="submit">
        <div class="space-y-1.5">
          <label class="text-[13.5px] font-semibold text-[#2d3440]" for="username">아이디</label>
          <Input id="username" v-model="username" placeholder="아이디(사번 또는 이메일)" autocomplete="username" class="!h-12 !rounded-xl !border-transparent !bg-[#f3f4f7] !px-4 !shadow-none" />
        </div>
        <div class="space-y-1.5">
          <label class="text-[13.5px] font-semibold text-[#2d3440]" for="password">비밀번호</label>
          <Input id="password" v-model="password" type="password" placeholder="비밀번호" autocomplete="current-password" class="!h-12 !rounded-xl !border-transparent !bg-[#f3f4f7] !px-4 !shadow-none" />
        </div>
        <Button type="submit" class="!h-12 w-full !rounded-xl !bg-[#0a0a0f] text-[16px] hover:!bg-black disabled:!opacity-40" :disabled="!ready" :loading="loading">로그인<ArrowRight class="size-4" /></Button>
        <p v-if="error" class="text-center text-sm text-destructive">{{ error }}</p>
      </form>
  </AuthLayout>
</template>
