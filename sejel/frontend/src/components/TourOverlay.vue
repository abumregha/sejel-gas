<template>
  <div v-if="state.active" dir="rtl" class="fixed inset-0 z-[70] tour-root" data-testid="tour-overlay">
    <!-- Dimmed backdrop in four panels so the target stays bright. -->
    <div v-if="!state.rect" class="absolute inset-0 bg-gray-900/60" />
    <template v-else>
      <div class="absolute bg-gray-900/60" :style="panelTop" />
      <div class="absolute bg-gray-900/60" :style="panelBottom" />
      <div class="absolute bg-gray-900/60" :style="panelStart" />
      <div class="absolute bg-gray-900/60" :style="panelEnd" />
      <div class="absolute rounded-xl ring-4 ring-blue-400/90 tour-hole" :style="holeStyle" />
    </template>

    <!-- Animated mouse pointer: slides to each target, then taps. -->
    <div v-if="state.rect" class="absolute tour-pointer" :style="pointerStyle" aria-hidden="true">
      <svg :key="state.index" width="52" height="52" viewBox="0 0 32 32" fill="none" class="tour-tap drop-shadow-lg">
        <path d="M9 3.5 22.5 16.5l-5.6.9 3.1 6.4-2.6 1.2-3-6.4-4.1 3.9z"
          fill="#ffffff" stroke="#1d4ed8" stroke-width="1.6" stroke-linejoin="round" />
      </svg>
    </div>

    <!-- Step card -->
    <div ref="tip" class="absolute bg-white rounded-2xl shadow-2xl border border-gray-200 p-4 sm:p-5 tour-card"
      :style="tipStyle" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body"
      data-testid="tour-card">
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="text-sm font-bold text-blue-800 bg-blue-100 rounded-full px-2.5 py-1" data-testid="tour-progress">
          خطوة {{ state.index + 1 }} من {{ total }}
        </span>
        <button class="p-2 -m-1 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          aria-label="إنهاء الجولة" title="إنهاء الجولة" @click="stop">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
      </div>
      <h2 id="tour-title" class="font-bold text-lg text-gray-900">{{ currentStep?.title }}</h2>
      <p id="tour-body" class="text-base text-gray-700 mt-1.5 leading-relaxed">{{ currentStep?.body }}</p>

      <div class="flex items-center gap-2 mt-4">
        <button ref="primaryBtn" data-testid="tour-next"
          class="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white font-bold text-base px-4 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600"
          @click="next">
          {{ isLast ? 'إنهاء الجولة' : 'التالي' }}
        </button>
        <button v-if="!isFirst" data-testid="tour-prev"
          class="min-h-[44px] rounded-xl border border-gray-300 text-gray-800 font-medium text-base px-4 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
          @click="prev">
          السابق
        </button>
        <button v-if="!isLast" data-testid="tour-skip"
          class="min-h-[44px] rounded-xl text-gray-600 font-medium text-base px-3 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          @click="finish">
          تخطّي
        </button>
      </div>
      <p class="text-sm text-gray-500 mt-2 text-center">↵ التالي · Esc للإغلاق</p>
    </div>

    <p class="sr-only" aria-live="polite">{{ announcement }}</p>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTour } from '../composables/useTour'

const { state, currentStep, isFirst, isLast, total, next, prev, stop, finish } = useTour()

const tip = ref(null)
const primaryBtn = ref(null)
const tipSize = ref({ width: 340, height: 220 })

const GAP = 14
const holeStyle = computed(() => ({
  top: `${Math.max(0, state.rect.top - 8)}px`,
  left: `${Math.max(0, state.rect.left - 8)}px`,
  width: `${state.rect.width + 16}px`,
  height: `${state.rect.height + 16}px`,
}))

// Four dim panels leave an interactive-looking hole; the overlay itself blocks
// clicks, which keeps a lost user from wandering off mid-tour.
const panelTop = computed(() => ({ top: '0', left: '0', right: '0', height: `${Math.max(0, state.rect.top - 8)}px` }))
const panelBottom = computed(() => ({ top: `${state.rect.bottom + 8}px`, left: '0', right: '0', bottom: '0' }))
const panelStart = computed(() => ({
  top: `${Math.max(0, state.rect.top - 8)}px`, right: '0', width: `${Math.max(0, window.innerWidth - state.rect.right - 8)}px`, height: `${state.rect.height + 16}px`,
}))
const panelEnd = computed(() => ({
  top: `${Math.max(0, state.rect.top - 8)}px`, left: '0', width: `${Math.max(0, state.rect.left - 8)}px`, height: `${state.rect.height + 16}px`,
}))

const pointerStyle = computed(() => {
  const r = state.rect
  return {
    top: `${r.top + r.height - 18}px`,
    left: `${Math.max(6, r.right || r.left + r.width) - 34}px`,
  }
})

const placement = computed(() => (currentStep.value?.placement || 'auto'))

const tipStyle = computed(() => {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const w = Math.min(tipSize.value.width, vw - 24)
  const h = tipSize.value.height
  if (!state.rect) {
    return { top: `${Math.max(12, (vh - h) / 2)}px`, left: `${Math.max(12, (vw - w) / 2)}px`, width: `${w}px` }
  }
  const r = state.rect
  let place = placement.value
  const roomBelow = vh - r.bottom
  const roomAbove = r.top
  if (place === 'auto') place = roomBelow >= h + GAP + 12 ? 'bottom' : roomAbove >= h + GAP + 12 ? 'top' : 'bottom'

  let top
  if (place === 'top') top = r.top - h - GAP
  else if (place === 'bottom') top = r.bottom + GAP
  else top = Math.min(Math.max(12, r.top), vh - h - 12)

  let left
  const center = r.left + r.width / 2 - w / 2
  if (place === 'left' || place === 'right') {
    left = place === 'left' ? r.left - w - GAP : r.right + GAP
    if (left < 12 || left + w > vw - 12) left = Math.min(Math.max(12, center), vw - w - 12)
  } else {
    left = Math.min(Math.max(12, center), Math.max(12, vw - w - 12))
  }
  top = Math.min(Math.max(12, top), Math.max(12, vh - h - 12))
  return { top: `${top}px`, left: `${left}px`, width: `${w}px` }
})

const announcement = computed(() =>
  currentStep.value ? `خطوة ${state.index + 1} من ${total.value}: ${currentStep.value.title}` : ''
)

async function measureTip() {
  await nextTick()
  if (tip.value) tipSize.value = { width: tip.value.offsetWidth || 340, height: tip.value.offsetHeight || 220 }
  primaryBtn.value?.focus()
}

watch(() => [state.index, state.rect], measureTip, { deep: true })
onMounted(() => {
  measureTip()
  window.addEventListener('resize', measureTip)
  // Document-level so Esc/arrow keys work even when focus sits outside the card
  // (e.g. on the button that started the tour).
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', measureTip)
  document.removeEventListener('keydown', onKeydown)
})

function onKeydown(e) {
  if (!state.active) return
  if (e.key === 'Escape') { e.preventDefault(); stop(); return }
  if (e.key === 'Tab') {
    // Keep focus inside the step card while the tour is running.
    const focusables = Array.from(
      tip.value?.querySelectorAll('button:not([disabled])') || []
    )
    if (!focusables.length) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    return
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); next() } // RTL: forward is left
  else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); prev() }
  else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); next() }
}
</script>

<style scoped>
.tour-card { max-width: 360px; }
.tour-pointer {
  transition: top 0.45s cubic-bezier(0.22, 1, 0.36, 1), left 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}
.tour-tap { animation: tour-tap 0.75s ease-out 1; transform-origin: 20% 20%; }
@keyframes tour-tap {
  0% { transform: scale(0.7); opacity: 0; }
  45% { transform: scale(1.08); opacity: 1; }
  70% { transform: scale(0.96); }
  100% { transform: scale(1); opacity: 1; }
}
.tour-hole { animation: tour-pulse 1.8s ease-in-out infinite; }
@keyframes tour-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.45); }
  50% { box-shadow: 0 0 0 12px rgba(37, 99, 235, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .tour-pointer, .tour-tap, .tour-hole { transition: none; animation: none; }
}
</style>
