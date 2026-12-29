<template>
  <span class="helptip relative inline-flex align-middle" dir="rtl" :class="{ 'helptip-open': shown }">
    <button type="button" :aria-label="text" :aria-expanded="shown" tabindex="0"
      @click="shown = !shown" @keydown.esc="shown = false"
      class="helptip-btn w-7 h-7 rounded-full bg-gray-200 text-gray-700 hover:bg-gray-300 text-sm font-bold flex items-center justify-center cursor-help leading-none focus:outline-none focus:ring-2 focus:ring-primary">؟</button>
    <span class="helptip-pop absolute z-50 bottom-full mb-2 right-1/2 translate-x-1/2 w-64 bg-gray-900 text-white text-sm rounded-lg px-3 py-2 shadow-lg leading-relaxed pointer-events-none text-right">
      {{ text }}
    </span>
  </span>
</template>
<script setup>
// Arabic "?" help tooltip (client request): hover, focus or tap the question
// mark next to a card title to pop a short RTL explanation. Tap support and
// Escape dismissal matter for touch screens and keyboard users.
import { ref } from 'vue'
defineProps({ text: { type: String, required: true } })
const shown = ref(false)
</script>
<style scoped>
.helptip-pop { display: none; }
.helptip:hover .helptip-pop,
.helptip:focus-within .helptip-pop,
.helptip-open .helptip-pop { display: inline-block; }
</style>
