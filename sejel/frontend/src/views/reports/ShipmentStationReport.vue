<template>
  <div class="space-y-4" dir="rtl">
    <div class="flex flex-wrap items-end gap-3">
      <h2 class="text-lg font-bold text-gray-800 ml-auto">تقرير الشحنات — المحطة</h2>
      <label class="block">
        <span class="text-xs text-gray-500">السنة</span>
        <input v-model.number="year" type="number" min="2000"
          class="mt-1 w-28 min-h-[44px] border border-gray-300 rounded-xl px-3 text-sm tabular-nums" />
      </label>
      <label class="block">
        <span class="text-xs text-gray-500">الشهر</span>
        <input v-model.number="month" type="number" min="1" max="12"
          class="mt-1 w-24 min-h-[44px] border border-gray-300 rounded-xl px-3 text-sm tabular-nums" />
      </label>
      <button data-testid="shipment-report-load" @click="load"
        class="min-h-[44px] px-5 rounded-xl bg-primary text-white text-sm font-semibold">عرض</button>
      <button @click="exportExcel" class="min-h-[44px] px-4 rounded-xl border border-gray-300 text-sm">Excel</button>
      <button @click="printReport" class="min-h-[44px] px-4 rounded-xl border border-gray-300 text-sm">طباعة</button>
    </div>

    <div v-if="error" class="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">{{ error }}</div>
    <div v-else class="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="bg-gray-50 text-gray-600">
          <tr>
            <th class="p-3 text-right">رقم الفاتورة</th>
            <th class="p-3 text-right">التاريخ</th>
            <th class="p-3 text-right">كمية الفاتورة (لتر)</th>
            <th class="p-3 text-right">الحالة</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.name" class="border-t border-gray-100">
            <td class="p-3">{{ r.invoice_number || r.manual_invoice_number || '—' }}</td>
            <td class="p-3 tabular-nums">{{ r.shipment_date }}</td>
            <td class="p-3 tabular-nums">{{ fmt(r.invoiced_qty) }}</td>
            <td class="p-3">{{ statusLabel(r.status) }}</td>
          </tr>
          <tr v-if="!rows.length"><td colspan="4" class="p-6 text-center text-gray-400">لا توجد شحنات في هذا الشهر</td></tr>
        </tbody>
        <tfoot class="bg-gray-50 font-bold">
          <tr>
            <td class="p-3">الإجمالي ({{ totals.count }})</td>
            <td class="p-3"></td>
            <td class="p-3 tabular-nums">{{ fmt(totals.total_invoiced_qty) }}</td>
            <td class="p-3"></td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import api from '../../api'
import friendlyError from '../../errors'
import { useStationStore } from '../../stores/station'

const stationStore = useStationStore()
const now = new Date()
const year = ref(now.getFullYear())
const month = ref(now.getMonth() + 1)
const rows = ref([])
const totals = reactive({ count: 0, total_invoiced_qty: 0 })
const error = ref('')
const fmt = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const statusLabel = (s) => ({
  scheduled: 'مجدولة', in_transit: 'في الطريق', received: 'مستلمة', undelivered: 'غير مسلّمة',
}[s] || s)
const query = () => `?month=${month.value}&year=${year.value}&station=${stationStore.currentStation || ''}`

async function load() {
  error.value = ''
  try {
    const { data } = await api.get(`/reports/shipments-monthly-station/${query()}`)
    rows.value = data?.rows || []
    Object.assign(totals, data?.totals || {})
  } catch (e) {
    error.value = friendlyError(e)
  }
}
function exportExcel() {
  window.open(`/api/reports/shipments-monthly-station/export/${query()}`, '_blank')
}
function printReport() {
  window.open(`/api/reports/shipments-monthly-station/print/${query()}`, '_blank')
}
onMounted(load)
</script>
