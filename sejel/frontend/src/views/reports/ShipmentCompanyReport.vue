<template>
  <div class="space-y-4" dir="rtl">
    <div class="flex flex-wrap items-end gap-3">
      <h2 class="text-lg font-bold text-gray-800 ml-auto">تقرير الشحنات — الشركة</h2>
      <label class="block">
        <span class="text-xs text-gray-500">السنة</span>
        <input v-model.number="year" type="number" min="2000"
          class="mt-1 w-28 min-h-[44px] border border-gray-300 rounded-xl px-3 text-sm" />
      </label>
      <label class="block">
        <span class="text-xs text-gray-500">الشهر</span>
        <input v-model.number="month" type="number" min="1" max="12"
          class="mt-1 w-24 min-h-[44px] border border-gray-300 rounded-xl px-3 text-sm" />
      </label>
      <button @click="load" class="min-h-[44px] px-5 rounded-xl bg-primary text-white text-sm font-semibold">عرض</button>
    </div>

    <div v-if="error" class="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">{{ error }}</div>
    <template v-else>
      <div class="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-gray-50 text-gray-600">
            <tr>
              <th class="p-3 text-right">رقم الفاتورة</th>
              <th class="p-3 text-right">التاريخ</th>
              <th class="p-3 text-right">المفوتر</th>
              <th class="p-3 text-right">المقيس</th>
              <th class="p-3 text-right">عجز الفاتورة</th>
              <th class="p-3 text-right">العجز المقيس</th>
              <th class="p-3 text-right">الفرق</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.name" class="border-t border-gray-100">
              <td class="p-3">{{ r.invoice_number || r.manual_invoice_number || '—' }}</td>
              <td class="p-3 tabular-nums">{{ r.shipment_date }}</td>
              <td class="p-3 tabular-nums">{{ fmt(r.invoiced_qty) }}</td>
              <td class="p-3 tabular-nums">{{ fmt(r.measured_qty) }}</td>
              <td class="p-3 tabular-nums">{{ fmt(r.stated_shortage) }}</td>
              <td class="p-3 tabular-nums">{{ fmt(r.measured_shortage) }}</td>
              <td class="p-3 tabular-nums">{{ fmt(r.shortage_gap) }}</td>
            </tr>
            <tr v-if="!rows.length"><td colspan="7" class="p-6 text-center text-gray-400">لا توجد شحنات في هذا الشهر</td></tr>
          </tbody>
        </table>
      </div>

      <div v-if="depositsEnabled" class="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <h3 class="font-bold text-gray-800 mb-3">أرصدة الودائع</h3>
        <table class="w-full text-sm" dir="rtl">
          <thead class="bg-gray-50 text-gray-600">
            <tr><th class="p-2 text-right">رقم الفاتورة</th><th class="p-2 text-right">المبلغ</th><th class="p-2 text-right">الرصيد</th></tr>
          </thead>
          <tbody>
            <tr v-for="d in deposits" :key="d.name" class="border-t border-gray-100">
              <td class="p-2">{{ d.invoice_number }}</td>
              <td class="p-2 tabular-nums">{{ fmt(d.deposit_amount) }}</td>
              <td class="p-2 tabular-nums">{{ fmt(d.balance) }}</td>
            </tr>
          </tbody>
          <tfoot class="bg-gray-50 font-bold">
            <tr><td class="p-2">الإجمالي</td><td class="p-2"></td><td class="p-2 tabular-nums">{{ fmt(depositTotal) }}</td></tr>
          </tfoot>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import api from '../../api'
import friendlyError from '../../errors'
import { useStationStore } from '../../stores/station'

const stationStore = useStationStore()
const now = new Date()
const year = ref(now.getFullYear())
const month = ref(now.getMonth() + 1)
const rows = ref([])
const deposits = ref([])
const depositsEnabled = ref(false)
const depositTotal = ref(0)
const error = ref('')
const fmt = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

async function load() {
  error.value = ''
  try {
    const { data } = await api.get('/reports/shipments-monthly-company/', {
      params: { month: month.value, year: year.value, station: stationStore.currentStation },
    })
    rows.value = data?.rows || []
    deposits.value = data?.deposits || []
    depositsEnabled.value = !!data?.deposits_enabled
    depositTotal.value = Number(data?.deposit_balance_total || 0)
  } catch (e) {
    error.value = friendlyError(e)
  }
}
onMounted(load)
</script>
