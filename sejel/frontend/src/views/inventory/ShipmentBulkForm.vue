<template>
  <div class="space-y-4" dir="rtl" data-testid="shipment-bulk-form">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-lg font-bold text-gray-800">إدخال عدة شحنات</h2>
        <p class="text-sm text-gray-600">سجّل كل شحنات يوم الاستلام دفعة واحدة، ثم احفظها معاً.</p>
      </div>
      <span class="text-sm font-bold text-blue-800 bg-blue-100 rounded-full px-3 py-1" data-testid="bulk-count">
        {{ rows.length }} {{ rows.length === 1 ? 'شحنة' : 'شحنات' }}
      </span>
    </div>

    <!-- Shared fields (station, day, default status, invoice source) -->
    <section class="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label class="block">
        <span class="text-sm font-medium text-gray-700">المحطة</span>
        <select v-model="station" data-testid="bulk-station" @change="onStationChange"
          class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base">
          <option value="">— اختر المحطة —</option>
          <option v-for="s in stations" :key="s.name" :value="s.name">{{ s.station_name || s.name }}</option>
        </select>
      </label>
      <label class="block">
        <span class="text-sm font-medium text-gray-700">تاريخ الاستلام (لكل الشحنات)</span>
        <input v-model="shipment_date" data-testid="bulk-date" type="date"
          class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base" />
      </label>
      <label class="block">
        <span class="text-sm font-medium text-gray-700">الحالة الافتراضية للجديدة</span>
        <select v-model="defaultStatus" data-testid="bulk-default-status"
          class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base">
          <option v-for="s in STATUS" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
      </label>
      <div>
        <span class="text-sm font-medium text-gray-700 block mb-1">نوع الفاتورة</span>
        <div class="flex gap-2">
          <button type="button" data-testid="bulk-source-company" @click="setSource('company')"
            :class="invoice_source === 'company' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700'"
            class="flex-1 min-h-[48px] rounded-xl text-sm font-bold">فاتورة شركة</button>
          <button type="button" data-testid="bulk-source-manual" @click="setSource('manual')"
            :class="invoice_source === 'manual' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700'"
            class="flex-1 min-h-[48px] rounded-xl text-sm font-bold">فاتورة يدوية</button>
        </div>
      </div>
    </section>

    <!-- Summary of the last save -->
    <div v-if="summaryMessage" data-testid="bulk-summary"
      class="rounded-xl border p-3 text-base" :class="summaryErrors ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'"
      :role="summaryErrors ? 'alert' : 'status'">
      {{ summaryMessage }}
    </div>

    <!-- Rows -->
    <div v-for="(row, i) in rows" :key="row.id" class="bg-white rounded-2xl border border-gray-200 shadow-sm p-4"
      :data-testid="'bulk-row-' + (i + 1)">
      <div class="flex items-center justify-between mb-3">
        <span class="font-bold text-gray-800">الشحنة {{ i + 1 }}</span>
        <button type="button" @click="removeRow(row.id)" :aria-label="'حذف الشحنة ' + (i + 1)"
          :data-testid="'bulk-remove-' + (i + 1)"
          class="min-h-[44px] px-3 rounded-lg border border-red-200 text-red-700 text-sm font-bold hover:bg-red-50">
          حذف
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label class="block">
          <span class="text-sm text-gray-600">{{ invoice_source === 'manual' ? 'رقم الفاتورة اليدوية (مطلوب)' : 'رقم الفاتورة' }}</span>
          <input v-model="row[invoice_source === 'manual' ? 'manual_invoice_number' : 'invoice_number']"
            type="text" :data-testid="'bulk-invoice-' + (i + 1)"
            class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base" />
        </label>
        <label class="block">
          <span class="text-sm text-gray-600">نوع الوقود</span>
          <select v-model="row.fuel_type" :data-testid="'bulk-fuel-' + (i + 1)"
            class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base">
            <option value="">— اختر النوع —</option>
            <option v-for="f in fuels" :key="f.name" :value="f.name">{{ f.fuel_name || f.name }}</option>
          </select>
        </label>
        <label class="block">
          <span class="text-sm text-gray-600">كمية الفاتورة (لتر)</span>
          <input v-model.number="row.invoiced_qty" type="number" min="0" step="0.01"
            :data-testid="'bulk-qty-' + (i + 1)"
            class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base tabular-nums" />
        </label>
        <label class="block">
          <span class="text-sm text-gray-600">القراءة قبل التفريغ (اختياري)</span>
          <input v-model.number="row.pre_reading" type="number" step="0.01"
            :data-testid="'bulk-pre-' + (i + 1)"
            class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base tabular-nums" />
        </label>
        <label class="block">
          <span class="text-sm text-gray-600">القراءة بعد التفريغ (اختياري)</span>
          <input v-model.number="row.post_reading" type="number" step="0.01"
            :data-testid="'bulk-post-' + (i + 1)"
            class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base tabular-nums" />
        </label>
        <label class="block">
          <span class="text-sm text-gray-600">أو الكمية المقيسة مباشرة</span>
          <input v-model.number="row.measured_qty" type="number" min="0" step="0.01"
            :disabled="row.pre_reading !== '' && row.post_reading !== ''"
            :data-testid="'bulk-measured-' + (i + 1)"
            class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base tabular-nums disabled:bg-gray-50" />
        </label>
        <label class="block">
          <span class="text-sm text-gray-600">الحالة</span>
          <select v-model="row.status" :data-testid="'bulk-status-' + (i + 1)"
            class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base">
            <option v-for="s in STATUS" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </label>
        <label class="block">
          <span class="text-sm text-gray-600">العجز المذكور (لتر)</span>
          <input v-model.number="row.stated_shortage" type="number" min="0" step="0.01"
            class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base tabular-nums" />
        </label>
        <template v-if="isCompanyRole">
          <label class="block">
            <span class="text-sm text-gray-600">الوديعة</span>
            <select v-model="row.deposit" :data-testid="'bulk-deposit-' + (i + 1)"
              class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base">
              <option value="">— بلا وديعة —</option>
              <option v-for="d in deposits" :key="d.name" :value="d.name">{{ d.invoice_number || d.name }}</option>
            </select>
          </label>
          <label class="block">
            <span class="text-sm text-gray-600">سعر اللتر</span>
            <input v-model="row.unit_price" type="number" step="0.00000001"
              :data-testid="'bulk-price-' + (i + 1)"
              class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-base tabular-nums" />
          </label>
        </template>
      </div>

      <div v-if="row.error" class="mt-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm p-2"
        :data-testid="'bulk-error-' + (i + 1)" role="alert">{{ row.error }}</div>
    </div>

    <button type="button" data-testid="bulk-add-row" @click="addRow"
      class="w-full min-h-[52px] rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 text-blue-800 font-bold text-base hover:bg-blue-50">
      + إضافة شحنة أخرى
    </button>

    <div class="bg-white rounded-2xl border border-gray-200 p-3 space-y-3">
      <label class="flex items-center gap-2 text-sm text-gray-700">
        <input v-model="confirmAnomaly" type="checkbox" data-testid="bulk-confirm-anomaly" class="w-5 h-5" />
        <span>أؤكد صحة الكميات غير المعتادة (تجاوز تنبيه الكمية)</span>
      </label>
      <label class="flex items-center gap-2 text-sm text-gray-700">
        <input v-model="confirmUnmeasured" type="checkbox" data-testid="bulk-confirm-unmeasured" class="w-5 h-5" />
        <span>تأكيد استلام دون قياس للشحنات المستلمة غير المقيسة</span>
      </label>
      <div class="flex gap-3">
        <router-link :to="simpleMode ? '/simple/' : '/inventory/shipments'"
          class="px-5 py-3 rounded-xl border border-gray-300 text-sm min-h-[48px] flex items-center">إلغاء</router-link>
        <button data-testid="bulk-save" @click="save" :disabled="saving || !rows.length"
          class="flex-1 min-h-[52px] rounded-xl bg-primary text-white font-bold disabled:opacity-50">
          {{ saving ? 'جارٍ حفظ الشحنات…' : 'حفظ كل الشحنات (' + rows.length + ')' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
// Multiple shipments arriving on the same day, entered in one pass.
// One row per invoice, shared station/date, and per-row error reporting from
// sejel_app.api.shipments.create_many (each row isolated in its own savepoint).
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../../api'
import friendlyError from '../../errors'
import { useToast } from '../../composables/useToast'

const STATUS = [
  { value: 'scheduled', label: 'مجدولة' },
  { value: 'in_transit', label: 'في الطريق' },
  { value: 'received', label: 'مستلمة' },
  { value: 'undelivered', label: 'غير مسلّمة' },
]

const props = defineProps({
  stations: { type: Array, default: () => [] },
  fuels: { type: Array, default: () => [] },
  deposits: { type: Array, default: () => [] },
  isCompanyRole: { type: Boolean, default: false },
  requireInvoice: { type: Boolean, default: false },
  simpleMode: { type: Boolean, default: false },
  initialStation: { type: String, default: '' },
  initialDate: { type: String, default: '' },
})

const router = useRouter()
const { show } = useToast()

const station = ref(props.initialStation)
const shipment_date = ref(props.initialDate || new Date().toISOString().slice(0, 10))
const defaultStatus = ref('received')
const invoice_source = ref('company')
const confirmAnomaly = ref(false)
const confirmUnmeasured = ref(false)
const saving = ref(false)
const summaryMessage = ref('')
const summaryErrors = ref(false)
let nextId = 1

const rows = ref([])

function newRequestId() {
  return `bulk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}
function makeRow() {
  return {
    id: nextId++,
    request_id: newRequestId(),
    invoice_number: '', manual_invoice_number: '', fuel_type: '',
    invoiced_qty: '', pre_reading: '', post_reading: '', measured_qty: '',
    status: defaultStatus.value, stated_shortage: 0,
    deposit: '', unit_price: '', error: '',
  }
}
function addRow() { rows.value.push(makeRow()) }
function removeRow(id) { rows.value = rows.value.filter((r) => r.id !== id) }
function setSource(src) {
  invoice_source.value = src
  rows.value.forEach((r) => { r.invoice_number = ''; r.manual_invoice_number = '' })
}
function onStationChange() {
  rows.value.forEach((r) => { r.deposit = ''; r.unit_price = '' })
}

// Start with two rows: the common "two trucks came today" case.
addRow()
addRow()

const sharedFields = computed(() => ({
  station: station.value,
  shipment_date: shipment_date.value,
  invoice_source: invoice_source.value,
}))

function buildRow(row) {
  const data = {
    ...sharedFields.value,
    fuel_type: row.fuel_type,
    status: row.status,
    invoiced_qty: Number(row.invoiced_qty),
    stated_shortage: Number(row.stated_shortage || 0),
    request_id: row.request_id,
  }
  if (invoice_source.value === 'manual') {
    data.manual_invoice_number = row.manual_invoice_number
  } else if (row.invoice_number) {
    data.invoice_number = row.invoice_number
  }
  if (row.pre_reading !== '' && row.pre_reading !== null) data.pre_reading = Number(row.pre_reading)
  if (row.post_reading !== '' && row.post_reading !== null) data.post_reading = Number(row.post_reading)
  if ((data.pre_reading === undefined || data.post_reading === undefined) && row.measured_qty !== '' && row.measured_qty !== null) {
    data.measured_qty = Number(row.measured_qty)
  }
  if (row.status === 'received' && confirmUnmeasured.value && data.measured_qty === undefined && data.pre_reading === undefined) {
    data.confirm_unmeasured = 1
  }
  if (props.isCompanyRole && row.deposit) {
    data.deposit = row.deposit
    data.unit_price = Number(row.unit_price)
  }
  if (confirmAnomaly.value) data.confirm_anomaly = 1
  return data
}

async function save() {
  summaryMessage.value = ''
  summaryErrors.value = false
  const invalid = []
  rows.value.forEach((row, i) => {
    row.error = ''
    if (!station.value) invalid.push(`الشحنة ${i + 1}: اختر المحطة`)
    else if (!row.fuel_type) invalid.push(`الشحنة ${i + 1}: اختر نوع الوقود`)
    else if (!(Number(row.invoiced_qty) > 0)) invalid.push(`الشحنة ${i + 1}: كمية الفاتورة يجب أن تكون أكبر من صفر`)
    else if (invoice_source.value === 'manual' && !row.manual_invoice_number) invalid.push(`الشحنة ${i + 1}: رقم الفاتورة اليدوية مطلوب`)
    else if (invoice_source.value === 'company' && props.requireInvoice && !row.invoice_number) invalid.push(`الشحنة ${i + 1}: رقم الفاتورة مطلوب`)
  })
  if (invalid.length) {
    summaryMessage.value = invalid.join(' · ')
    summaryErrors.value = true
    return
  }

  saving.value = true
  try {
    const payloads = rows.value.map(buildRow)
    const { data } = await api.post('/shipments/bulk-create/', {
      station: station.value,
      rows: payloads,
      confirm_anomaly: confirmAnomaly.value ? 1 : 0,
    })
    const created = data?.created || []
    const errors = data?.errors || []

    // Map errors back to the surviving rows before removing saved ones.
    rows.value.forEach((row, i) => { row.error = '' })
    errors.forEach((err) => {
      const target = rows.value[err.row - 1]
      if (target) target.error = err.message
    })
    const createdIndexes = new Set(created.map((c) => c.row - 1))
    rows.value = rows.value.filter((_, i) => !createdIndexes.has(i))

    const duplicates = created.filter((c) => c.duplicate).length
    summaryErrors.value = errors.length > 0
    summaryMessage.value = `تم حفظ ${created.length} شحنة${duplicates ? ` (منها ${duplicates} موجودة مسبقاً)` : ''}` +
      (errors.length ? ` — وتحتاج ${errors.length} شحنة إلى تعديل` : '')
    if (errors.length) {
      show(summaryMessage.value, 'error')
    } else {
      show(summaryMessage.value, 'success')
      router.push(props.simpleMode ? '/simple/' : '/inventory/shipments')
    }
  } catch (e) {
    summaryErrors.value = true
    summaryMessage.value = friendlyError(e)
    show(summaryMessage.value, 'error')
  } finally {
    saving.value = false
  }
}
</script>
