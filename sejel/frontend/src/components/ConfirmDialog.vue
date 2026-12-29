<template>
  <div v-if="open" class="fixed inset-0 z-50 flex items-center justify-center p-4" @keydown="onKeydown">
    <div class="absolute inset-0 bg-black/50" @click="cancel"></div>
    <div ref="panel" role="dialog" aria-modal="true" :aria-labelledby="titleId" :aria-describedby="descId"
      class="relative bg-white rounded-xl shadow-xl max-w-sm w-full p-6">
      <h3 :id="titleId" class="font-bold text-lg mb-2 text-gray-900">{{ titleText }}</h3>
      <p :id="descId" class="text-base text-gray-700 mb-6">{{ messageText }}</p>
      <div class="flex gap-3 justify-end">
        <button ref="cancelBtn" @click="cancel"
          class="px-5 py-3 min-h-[44px] rounded-lg border border-gray-300 text-base font-medium text-gray-800 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary">إلغاء</button>
        <button ref="confirmBtn" @click="confirm"
          :class="dangerText ? 'bg-red-600 hover:bg-red-700' : 'bg-primary hover:bg-primary/90'"
          class="px-5 py-3 min-h-[44px] rounded-lg text-white text-base font-bold focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary">{{ confirmTextValue }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
// Styled replacement for window.confirm (Q49). Usage:
//   const dlg = ref(null)
//   <ConfirmDialog ref="dlg" @confirm="doDelete" />
//   dlg.value.open({ title: 'حذف', message: '...', confirmText: 'حذف' })
import { ref, nextTick } from 'vue'

const props = defineProps({
  title: { type: String, default: 'تأكيد' },
  message: { type: String, default: 'هل أنت متأكد؟' },
  confirmText: { type: String, default: 'تأكيد' },
  danger: { type: Boolean, default: true },
})
const emit = defineEmits(['confirm'])

const open = ref(false)
const titleText = ref(props.title)
const messageText = ref(props.message)
const confirmTextValue = ref(props.confirmText)
const dangerText = ref(props.danger)
const panel = ref(null)
const cancelBtn = ref(null)
const confirmBtn = ref(null)
const titleId = 'confirm-dialog-title'
const descId = 'confirm-dialog-desc'
let resolveFn = null
let previousFocus = null

const openDialog = (opts = {}) => {
  previousFocus = document.activeElement
  titleText.value = opts.title || props.title
  messageText.value = opts.message || props.message
  confirmTextValue.value = opts.confirmText || props.confirmText
  dangerText.value = opts.danger !== undefined ? opts.danger : props.danger
  open.value = true
  nextTick(() => cancelBtn.value?.focus())
  return new Promise((resolve) => { resolveFn = resolve })
}

function close(value) {
  open.value = false
  resolveFn?.(value)
  resolveFn = null
  nextTick(() => previousFocus?.focus?.())
}

const confirm = () => { close(true); emit('confirm') }
const cancel = () => close(false)

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    cancel()
    return
  }
  if (e.key !== 'Tab') return
  const focusables = [cancelBtn.value, confirmBtn.value].filter(Boolean)
  if (!focusables.length) return
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

defineExpose({ open: openDialog })
</script>
