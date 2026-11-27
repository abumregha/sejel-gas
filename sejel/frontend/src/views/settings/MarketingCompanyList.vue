<template>
  <div class="space-y-4" dir="rtl">
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-bold text-gray-800">شركات التوريد</h2>
      <button data-testid="marketing-company-new" @click="startNew"
        class="bg-primary text-white px-4 py-2 rounded-xl text-sm font-semibold">+ شركة جديدة</button>
    </div>

    <form v-if="editing" @submit.prevent="save" class="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label class="block">
        <span class="text-xs text-gray-500">اسم الشركة</span>
        <input v-model="form.company_name" required class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm" />
      </label>
      <label class="block">
        <span class="text-xs text-gray-500">الاسم بالإنجليزية</span>
        <input v-model="form.company_name_en" class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm" />
      </label>
      <label class="flex items-center gap-2 text-sm">
        <input v-model="form.deposits_enabled" type="checkbox" class="w-5 h-5" />
        تفعيل الودائع
      </label>
      <label class="flex items-center gap-2 text-sm">
        <input v-model="form.require_invoice_number" type="checkbox" class="w-5 h-5" />
        رقم الفاتورة مطلوب
      </label>
      <label class="block">
        <span class="text-xs text-gray-500">حد فرق العجز (لتر)</span>
        <input v-model.number="form.shortage_gap_tolerance_liters" type="number" min="0" step="0.01"
          class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm" />
      </label>
      <label class="block">
        <span class="text-xs text-gray-500">إنذار الفاتورة اليدوية (يوم)</span>
        <input v-model.number="form.pending_invoice_alert_days" type="number" min="0" step="1"
          class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm" />
      </label>
      <div class="sm:col-span-2 flex gap-3">
        <button type="submit" :disabled="saving" class="px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold disabled:opacity-50">
          {{ saving ? 'جاري الحفظ…' : 'حفظ' }}
        </button>
        <button type="button" @click="editing = false" class="px-5 py-2.5 rounded-xl border border-gray-300 text-sm">إلغاء</button>
      </div>
    </form>

    <div v-if="error" class="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">{{ error }}</div>
    <div class="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="bg-gray-50 text-gray-600">
          <tr>
            <th class="p-3 text-right">الشركة</th>
            <th class="p-3 text-right">الودائع</th>
            <th class="p-3 text-right">رقم الفاتورة مطلوب</th>
            <th class="p-3 text-right">حد الفرق</th>
            <th class="p-3 text-right">إنذار (يوم)</th>
            <th class="p-3 text-right"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in rows" :key="c.name" class="border-t border-gray-100">
            <td class="p-3 font-semibold">{{ c.company_name }}</td>
            <td class="p-3">{{ c.deposits_enabled ? 'مفعّلة' : '—' }}</td>
            <td class="p-3">{{ c.require_invoice_number ? 'نعم' : 'لا' }}</td>
            <td class="p-3 tabular-nums">{{ c.shortage_gap_tolerance_liters }}</td>
            <td class="p-3 tabular-nums">{{ c.pending_invoice_alert_days }}</td>
            <td class="p-3">
              <button @click="edit(c)" class="text-primary text-xs hover:underline">تعديل</button>
            </td>
          </tr>
          <tr v-if="!rows.length"><td colspan="6" class="p-6 text-center text-gray-400">لا توجد شركات مسجلة</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import api from '../../api'
import friendlyError from '../../errors'

const rows = ref([])
const editing = ref(false)
const saving = ref(false)
const error = ref('')
const form = reactive({
  name: '', company_name: '', company_name_en: '', deposits_enabled: false,
  require_invoice_number: false, shortage_gap_tolerance_liters: 200, pending_invoice_alert_days: 7,
})

async function load() {
  try {
    const { data } = await api.get('/marketing-companies/', { params: { limit_page_length: 0 } })
    rows.value = data?.results || []
  } catch (e) {
    error.value = friendlyError(e)
  }
}
function startNew() {
  Object.assign(form, {
    name: '', company_name: '', company_name_en: '', deposits_enabled: false,
    require_invoice_number: false, shortage_gap_tolerance_liters: 200, pending_invoice_alert_days: 7,
  })
  editing.value = true
}
function edit(c) {
  Object.assign(form, {
    name: c.name, company_name: c.company_name || '', company_name_en: c.company_name_en || '',
    deposits_enabled: !!c.deposits_enabled, require_invoice_number: !!c.require_invoice_number,
    shortage_gap_tolerance_liters: c.shortage_gap_tolerance_liters ?? 200,
    pending_invoice_alert_days: c.pending_invoice_alert_days ?? 7,
  })
  editing.value = true
}
async function save() {
  saving.value = true
  error.value = ''
  const { name, ...payload } = form
  try {
    if (name) await api.put(`/marketing-companies/${name}/`, payload)
    else await api.post('/marketing-companies/', payload)
    editing.value = false
    await load()
  } catch (e) {
    error.value = friendlyError(e)
  } finally {
    saving.value = false
  }
}
onMounted(load)
</script>
