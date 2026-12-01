<script setup>
import BrandMark from './BrandMark.vue'
import RobotStage from './RobotStage.vue'

// 로그인·회원가입 공통. 어두운 바탕 위에 흰 카드: 왼쪽은 물결 그림 패널(문구), 오른쪽은 폼.
// 그림(public/brand/login-art.webp)은 카드 밖 바탕에도 어둡게 깔아 모서리에서 색이 비친다
</script>

<template>
  <div class="login-stage min-h-screen p-3 sm:p-5 lg:p-6">
    <div class="mx-auto grid min-h-[calc(100vh-1.5rem)] max-w-[1400px] overflow-hidden rounded-[28px] bg-white p-2 shadow-[0_24px_80px_rgba(0,0,0,0.5)] sm:min-h-[calc(100vh-2.5rem)] lg:min-h-[calc(100vh-3rem)] lg:grid-cols-2">
      <!-- 왼쪽: 그림 패널 -->
      <aside class="relative hidden flex-col justify-between overflow-hidden rounded-[22px] bg-[#0a0a0f] p-10 text-white lg:flex xl:p-12">
        <img src="/brand/login-art.webp" alt="" class="absolute inset-0 size-full object-cover object-[45%_50%]" />
        <!-- 위아래를 어둡게: 글자가 그림 위에서도 또렷하게 -->
        <span class="absolute inset-0 bg-gradient-to-b from-black/55 via-black/40 to-black/90" aria-hidden="true" />

        <p class="relative flex items-center gap-4 text-[11.5px] font-medium tracking-[0.2em] text-white/90">
          RMA INTELLIGENCE <span class="h-px w-24 bg-white/60" aria-hidden="true" />
        </p>

        <!-- PIXO 로봇: 장면 바탕(크림색)을 그대로 살린 둥근 카드를 사진 위에 띄운다 -->
        <div class="relative flex flex-1 items-center justify-center py-6">
          <div class="h-[280px] w-[240px] overflow-hidden rounded-[28px] bg-[#fffdf3] shadow-[0_18px_50px_rgba(0,0,0,0.45)] ring-1 ring-white/40 xl:h-[320px] xl:w-[270px]">
            <RobotStage />
          </div>
        </div>

        <div class="relative">
          <h1 class="text-balance font-display text-[40px] font-semibold leading-[1.25] tracking-[-0.03em] xl:text-[48px]">
            RMA, 더 명확한 분석.<br />더 빠른 대응.<br /><span class="text-[#ffb84d]">더 나은 품질.</span>
          </h1>
          <p class="mt-7 max-w-[420px] text-[14.5px] leading-[1.75] text-white/80">RMA 데이터에서 반복되는 문제를 발견하고,<br />근거 있는 의사결정으로 연결합니다.</p>
        </div>
      </aside>

      <!-- 오른쪽: 폼 -->
      <main class="flex flex-col px-6 py-8 sm:px-10 lg:px-12">
        <div class="flex justify-center"><BrandMark xl /></div>
        <div class="flex flex-1 items-center justify-center py-10">
          <div class="w-full max-w-[400px]"><slot /></div>
        </div>
        <p class="text-center text-[12px] text-[#6f7684]">© 2026 E!ffect RMA Intelligence</p>
      </main>
    </div>
  </div>
</template>

<style scoped>
.login-stage {
  font-family: 'PyeojinGothic', var(--font-sans);
  background:
    linear-gradient(rgba(5, 5, 10, 0.62), rgba(5, 5, 10, 0.62)),
    #05050a url('/brand/login-art.webp') center / cover no-repeat;
}
</style>
