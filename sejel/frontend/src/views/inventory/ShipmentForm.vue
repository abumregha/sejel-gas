<template>
  <div class="space-y-5" dir="rtl">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-bold text-gray-800">{{ editing ? 'تعديل الشحنة' : 'شحنة جديدة' }}</h2>
      <div v-if="!editing" class="flex gap-2" data-testid="shipment-mode-toggle">
        <button type="button" data-testid="shipment-mode-single" @click="bulkMode = false"
          :class="!bulkMode ? 'bg-primary text-white' : 'bg-white border border-gray-300 text-gray-700'"
          class="min-h-[44px] px-4 rounded-xl text-sm font-bold">شحنة واحدة</button>
        <button type="button" data-testid="shipment-mode-bulk" @click="bulkMode = true"
          :class="bulkMode ? 'bg-primary text-white' : 'bg-white border border-gray-300 text-gray-700'"
          class="min-h-[44px] px-4 rounded-xl text-sm font-bold">عدة شحنات</button>
      </div>
    </div>

    <div v-if="loading" class="text-sm text-gray-600 py-6 text-center">جارٍ التحميل…</div>

    <ShipmentBulkForm v-else-if="showBulk"
      :stations="stations" :fuels="fuels" :deposits="deposits"
      :is-company-role="isCompanyRole" :require-invoice="requireInvoice"
      :simple-mode="simpleMode" :initial-station="form.station" :initial-date="form.shipment_date" />

    <template v-else>
      <!-- 1. الأساس -->
      <section class="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <button type="button" class="w-full flex items-center justify-between p-4 text-right"
          data-testid="shipment-section-basics" @click="sections.basics = !sections.basics">
          <span class="font-bold text-gray-800">الأساس</span>
          <span class="text-xs text-gray-400">{{ sections.basics ? '▲' : '▼' }}</span>
        </button>
        <div v-if="sections.basics" class="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="block">
            <span class="text-xs text-gray-500">المحطة</span>
            <select v-model="form.station" data-testid="shipment-station"
              class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm">
              <option value="">— اختر المحطة —</option>
              <option v-for="s in stations" :key="s.name" :value="s.name">{{ s.station_name || s.name }}</option>
            </select>
          </label>
          <label class="block">
            <span class="text-xs text-gray-500">نوع الوقود</span>
            <select v-model="form.fuel_type" data-testid="shipment-fuel"
              class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm">
              <option value="">— اختر النوع —</option>
              <option v-for="f in fuels" :key="f.name" :value="f.name">{{ f.fuel_name || f.name }}</option>
            </select>
          </label>
          <label class="block">
            <span class="text-xs text-gray-500">تاريخ الشحنة</span>
            <input v-model="form.shipment_date" data-testid="shipment-date" type="date"
              class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm" />
          </label>
          <label class="block">
            <span class="text-xs text-gray-500">الحالة</span>
            <select v-model="form.status" data-testid="shipment-status"
              class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm">
              <option v-for="s in STATUS" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </label>
          <label class="block sm:col-span-2">
            <span class="text-xs text-gray-500">ملاحظات</span>
            <textarea v-model="form.notes" rows="2"
              class="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"></textarea>
          </label>
        </div>
      </section>

      <!-- 2. الفاتورة -->
      <section class="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <button type="button" class="w-full flex items-center justify-between p-4 text-right"
          data-testid="shipment-section-invoice" @click="sections.invoice = !sections.invoice">
          <span class="font-bold text-gray-800">الفاتورة</span>
          <span class="text-xs text-gray-400">{{ form.invoice_source === 'manual' ? 'فاتورة يدوية' : 'فاتورة شركة' }}</span>
        </button>
        <div v-if="sections.invoice" class="px-4 pb-4 space-y-3">
          <div class="flex gap-2">
            <button type="button" data-testid="shipment-source-company"
              @click="form.invoice_source = 'company'"
              :class="form.invoice_source === 'company' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700'"
              class="px-4 py-2 rounded-lg text-sm font-semibold">فاتورة شركة</button>
            <button type="button" data-testid="shipment-source-manual"
              @click="form.invoice_source = 'manual'"
              :class="form.invoice_source === 'manual' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700'"
              class="px-4 py-2 rounded-lg text-sm font-semibold">فاتورة يدوية</button>
          </div>

          <label v-if="form.invoice_source === 'company'" class="block">
            <span class="text-xs text-gray-500">رقم الفاتورة {{ requireInvoice ? '(مطلوب)' : '(اختياري)' }}</span>
            <input v-model="form.invoice_number" data-testid="shipment-invoice-number" type="text"
              class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm" />
          </label>

          <template v-else>
            <label class="block">
              <span class="text-xs text-gray-500">رقم الفاتورة اليدوية (مطلوب)</span>
              <input v-model="form.manual_invoice_number" data-testid="shipment-manual-number" type="text"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm" />
            </label>
            <label class="block">
              <span class="text-xs text-gray-500">رقم فاتورة المبيعات الرسمي (يُضاف لاحقاً)</span>
              <input v-model="form.sales_invoice_number" data-testid="shipment-sales-number" type="text"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm" />
            </label>
          </template>

          <div v-if="form.invoice_status" class="text-xs text-gray-500">
            حالة الفاتورة:
            <b :class="form.invoice_status === 'complete' ? 'text-green-700' : 'text-amber-700'">
              {{ form.invoice_status === 'complete' ? 'مكتملة' : 'بانتظار الرقم' }}
            </b>
          </div>

          <!-- Company-only fields: not rendered, and never fetched, for other roles -->
          <div v-if="access.is_company" class="border-t border-gray-100 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3"
            data-testid="shipment-company-fields">
            <label class="block">
              <span class="text-xs text-gray-500">الوديعة</span>
              <select v-model="form.deposit" data-testid="shipment-deposit"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm">
                <option value="">— بلا وديعة —</option>
                <option v-for="d in deposits" :key="d.name" :value="d.name">{{ d.invoice_number || d.name }}</option>
              </select>
            </label>
            <label class="block">
              <span class="text-xs text-gray-500">سعر اللتر (8 خانات عشرية)</span>
              <input v-model="form.unit_price" data-testid="shipment-unit-price" type="number" step="0.00000001"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm tabular-nums" />
            </label>
          </div>
        </div>
      </section>

      <!-- 3. قياس الاستلام -->
      <section class="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <button type="button" class="w-full flex items-center justify-between p-4 text-right"
          data-testid="shipment-section-measurement" @click="sections.measurement = !sections.measurement">
          <span class="font-bold text-gray-800">قياس الاستلام</span>
          <span class="text-xs text-gray-400 tabular-nums">
            {{ effectiveMeasured === null ? '—' : fmt(effectiveMeasured) + ' لتر' }}
          </span>
        </button>
        <div v-if="sections.measurement" class="px-4 pb-4 space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="block">
              <span class="text-xs text-gray-500">كمية الفاتورة (لتر)</span>
              <input v-model.number="form.invoiced_qty" data-testid="shipment-invoiced-qty" type="number" min="0" step="0.01"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm tabular-nums" />
            </label>
            <label class="block">
              <span class="text-xs text-gray-500">العجز المذكور في الفاتورة (لتر)</span>
              <input v-model.number="form.stated_shortage" data-testid="shipment-stated-shortage" type="number" min="0" step="0.01"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm tabular-nums" />
            </label>
            <label class="block">
              <span class="text-xs text-gray-500">القراءة قبل التفريغ</span>
              <input v-model.number="form.pre_reading" data-testid="shipment-pre" type="number" step="0.01"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm tabular-nums" />
            </label>
            <label class="block">
              <span class="text-xs text-gray-500">القراءة بعد التفريغ</span>
              <input v-model.number="form.post_reading" data-testid="shipment-post" type="number" step="0.01"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm tabular-nums" />
            </label>
            <label class="block sm:col-span-2">
              <span class="text-xs text-gray-500">أو الكمية المقيسة مباشرة (بدون قراءتين)</span>
              <input v-model.number="form.measured_qty" data-testid="shipment-measured-qty" type="number" min="0" step="0.01"
                :disabled="form.pre_reading !== '' && form.post_reading !== ''"
                class="mt-1 w-full min-h-[48px] border border-gray-300 rounded-xl px-3 text-sm tabular-nums disabled:bg-gray-50" />
            </label>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center text-xs" data-testid="shipment-live-shortage">
            <div class="rounded-xl bg-gray-50 p-2">
              <div class="font-bold text-sm tabular-nums">{{ effectiveMeasured === null ? '—' : fmt(effectiveMeasured) }}</div>
              <div class="text-gray-500">المقيس</div>
            </div>
            <div class="rounded-xl bg-gray-50 p-2">
              <div class="font-bold text-sm tabular-nums">{{ measuredShortage === null ? '—' : fmt(measuredShortage) }}</div>
              <div class="text-gray-500">العجز المقيس</div>
            </div>
            <div class="rounded-xl p-2" :class="gapClass">
              <div class="font-bold text-sm tabular-nums">{{ gap === null ? '—' : fmt(gap) }}</div>
              <div>فرق العجز</div>
            </div>
          </div>

          <label v-if="form.status === 'received' && effectiveMeasured === null" class="flex items-center gap-2 text-sm">
            <input v-model="confirmUnmeasured" type="checkbox" data-testid="shipment-confirm-unmeasured"
              class="w-5 h-5" />
            <span>تأكيد الاستلام دون قياس</span>
          </label>
        </div>
      </section>

      <div v-if="error" class="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">{{ error }}</div>

      <div class="flex gap-3">
        <router-link :to="simpleMode ? '/simple/' : '/inventory/shipments'"
          class="px-5 py-3 rounded-xl border border-gray-300 text-sm">إلغاء</router-link>
        <button data-testid="shipment-save" @click="save()" :disabled="saving || !canSave"
          class="flex-1 min-h-[52px] rounded-xl bg-primary text-white font-bold disabled:opacity-50">
          {{ saving ? 'جاري الحفظ…' : 'حفظ الشحنة' }}
        </button>
      </div>

      <ConfirmDialog ref="anomalyDialog" @confirm="onAnomalyConfirm" />
    </template>
  </div>
</template>

<script setup>
// One form for every shipment entry point (manager mode and Simple Mode).
// Three collapsible sections; company-only fields are rendered only after the
// shipments-scoped capability probe confirms the role. A stable request_id
// makes retries safe over plain HTTP, where crypto.randomUUID is unavailable.
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../../api'
import friendlyError from '../../errors'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import ShipmentBulkForm from './ShipmentBulkForm.vue'
import { useToast } from '../../composables/useToast'
import { useAuthStore } from '../../stores/auth'
import { useStationStore } from '../../stores/station'

const STATUS = [
  { value: 'scheduled', label: 'مجدولة' },
  { value: 'in_transit', label: 'في الطريق' },
  { value: 'received', label: 'مستلمة' },
  { value: 'undelivered', label: 'غير مسلّمة' },
]

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const stationStore = useStationStore()
const { show } = useToast()
const isCompanyRole = computed(() => auth.role === 'company' || auth.isAdmin)

const editing = computed(() => !!route.params.id)
const bulkMode = ref(route.query.bulk === '1')
const showBulk = computed(() => !editing.value && bulkMode.value)
const simpleMode = computed(() => route.path.startsWith('/simple'))
const reqKey = 'sejel-shipment-request'
const newRequestId = () =>
  `shipment-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
let requestId = sessionStorage.getItem(reqKey) || newRequestId()

const loading = ref(true)
const saving = ref(false)
const error = ref('')
const stations = ref([])
const fuels = ref([])
const deposits = ref([])
const requireInvoice = ref(false)
const tolerance = ref(200)
const confirmUnmeasured = ref(false)
const anomalyDialog = ref(null)
const anomalyPayload = ref(null)

const sections = reactive({ basics: true, invoice: false, measurement: false })
const form = reactive({
  station: '', fuel_type: '', shipment_date: '', status: 'scheduled', notes: '',
  invoice_source: 'company', invoice_number: '', manual_invoice_number: '',
  sales_invoice_number: '', invoice_status: '', invoiced_qty: '', stated_shortage: 0,
  pre_reading: '', post_reading: '', measured_qty: '', deposit: '', unit_price: '',
})

const fmt = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const gapClass = computed(() =>
  Math.abs(gap.value || 0) > tolerance.value ? 'bg-amber-50 text-amber-800' : 'bg-gray-50 text-gray-700')

const effectiveMeasured = computed(() => {
  if (form.pre_reading !== '' && form.post_reading !== '') {
    const value = Number(form.post_reading) - Number(form.pre_reading)
    return Number.isFinite(value) ? value : null
  }
  if (form.measured_qty !== '' && form.measured_qty !== null) {
    const value = Number(form.measured_qty)
    return Number.isFinite(value) ? value : null
  }
  return null
})
const measuredShortage = computed(() => {
  if (effectiveMeasured.value === null) return null
  return Math.max(0, Number(form.invoiced_qty || 0) - effectiveMeasured.value)
})
const gap = computed(() => {
  if (measuredShortage.value === null) return null
  return measuredShortage.value - Number(form.stated_shortage || 0)
})
const canSave = computed(() => !!(form.station && form.fuel_type && form.shipment_date && Number(form.invoiced_qty) > 0))

async function loadCompanySettings() {
  requireInvoice.value = false
  tolerance.value = 200
  if (!form.station) return
  try {
    const { data: stationDoc } = await api.get(`/stations/${form.station}/`)
    const company = stationDoc?.marketing_company
    if (!company) return
    const { data: doc } = await api.get(`/marketing-companies/${company}/`)
    requireInvoice.value = !!doc?.require_invoice_number
    tolerance.value = Number(doc?.shortage_gap_tolerance_liters ?? 200)
  } catch { /* defaults remain */ }
}

async function loadDeposits() {
  deposits.value = []
  if (!isCompanyRole.value || !form.station) return
  try {
    const { data } = await api.get('/station-deposits/', {
      params: { station: form.station, limit_page_length: 0 },
    })
    deposits.value = data?.results || []
  } catch { /* company fields simply stay empty */ }
}

function buildPayload() {
  const payload = {
    station: form.station,
    fuel_type: form.fuel_type,
    shipment_date: form.shipment_date,
    status: form.status,
    notes: form.notes || '',
    invoice_source: form.invoice_source,
    invoiced_qty: Number(form.invoiced_qty),
    stated_shortage: Number(form.stated_shortage || 0),
  }
  if (form.invoice_source === 'manual') {
    payload.manual_invoice_number = form.manual_invoice_number
    if (form.sales_invoice_number) payload.sales_invoice_number = form.sales_invoice_number
  } else if (form.invoice_number) {
    payload.invoice_number = form.invoice_number
  }
  if (form.pre_reading !== '') payload.pre_reading = Number(form.pre_reading)
  if (form.post_reading !== '') payload.post_reading = Number(form.post_reading)
  if (form.pre_reading === '' && form.post_reading === '' && form.measured_qty !== '') {
    payload.measured_qty = Number(form.measured_qty)
  }
  if (form.status === 'received' && effectiveMeasured.value === null && confirmUnmeasured.value) {
    payload.confirm_unmeasured = 1
  }
  if (isCompanyRole.value && form.deposit) {
    payload.deposit = form.deposit
    payload.unit_price = Number(form.unit_price)
  }
  if (!editing.value) payload.request_id = requestId
  return payload
}

async function save(confirmed = false) {
  error.value = ''
  saving.value = true
  try {
    const payload = buildPayload()
    const { data } = await api.post('/shipments/anomaly-check/', { payload })
    if (data?.requires_confirmation && !confirmed) {
      anomalyPayload.value = payload
      const ok = await anomalyDialog.value.open({
        title: 'تنبيه في الكمية',
        message: (data.warnings || []).map((w) => w.message).join(' — ') || 'يرجى التأكيد قبل الحفظ',
        confirmText: 'تأكيد الحفظ',
        danger: false,
      })
      if (!ok) return
      payload.confirm_anomaly = 1
    }
    if (editing.value) {
      await api.put(`/shipments/${route.params.id}/`, payload)
    } else {
      await api.post('/shipments/', payload)
    }
    sessionStorage.removeItem(reqKey)
    requestId = newRequestId()
    show('تم حفظ الشحنة', 'success')
    router.push(simpleMode.value ? '/simple/' : '/inventory/shipments')
  } catch (e) {
    error.value = friendlyError(e)
  } finally {
    saving.value = false
  }
}

async function onAnomalyConfirm() {
  // ConfirmDialog already resolves its promise; this hook only keeps the
  // emitted event explicit for older callers. Save continues in save().
}

onMounted(async () => {
  const [s, f] = await Promise.all([
    api.get('/stations/', { params: { limit_page_length: 0 } }),
    api.get('/fuel-types/', { params: { limit_page_length: 0 } }),
  ])
  stations.value = s.data?.results || []
  fuels.value = f.data?.results || []

  if (editing.value) {
    try {
      const { data: doc } = await api.get(`/shipments/${route.params.id}/`)
      Object.assign(form, {
        station: doc.station || '', fuel_type: doc.fuel_type || '',
        shipment_date: doc.shipment_date || '', status: doc.status || 'scheduled',
        notes: doc.notes || '', invoice_source: doc.invoice_source || 'company',
        invoice_number: doc.invoice_number || '', manual_invoice_number: doc.manual_invoice_number || '',
        sales_invoice_number: doc.sales_invoice_number || '', invoice_status: doc.invoice_status || '',
        invoiced_qty: doc.invoiced_qty ?? '', stated_shortage: doc.stated_shortage ?? 0,
        pre_reading: doc.pre_reading ?? '', post_reading: doc.post_reading ?? '',
        measured_qty: doc.measured_qty ?? '', deposit: doc.deposit || '', unit_price: doc.unit_price ?? '',
      })
      confirmUnmeasured.value = !!doc.received_unmeasured
      sections.invoice = true
      sections.measurement = true
    } catch (e) {
      error.value = friendlyError(e)
    }
  } else {
    form.station = route.query.station || stationStore.currentStation || auth.stationId || ''
    form.shipment_date = route.query.date || new Date().toISOString().slice(0, 10)
    if (route.query.type === 'arrival') sections.measurement = true
  }
  await loadCompanySettings()
  await loadDeposits()
  loading.value = false
})
</script>
