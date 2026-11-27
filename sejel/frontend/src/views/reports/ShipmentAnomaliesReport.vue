<template>
  <div class="space-y-4" dir="rtl">
    <h2 class="text-lg font-bold text-gray-800">إنذارات الشحنات</h2>
    <div v-if="error" class="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">{{ error }}</div>
    <div v-else class="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="bg-gray-50 text-gray-600">
          <tr>
            <th class="p-3 text-right">رقم الفاتورة</th>
            <th class="p-3 text-right">التاريخ</th>
            <th class="p-3 text-right">فرق العجز</th>
            <th class="p-3 text-right">السبب</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.name" class="border-t border-gray-100">
            <td class="p-3">{{ r.invoice_number || r.manual_invoice_number || '—' }}</td>
            <td class="p-3 tabular-nums">{{ r.shipment_date }}</td>
            <td class="p-3 tabular-nums">{{ fmt(r.shortage_gap) }}</td>
            <td class="p-3">
              <span v-for="x in r.reasons" :key="x.code" class="inline-block ml-1 rounded-full bg-amber-50 text-amber-800 px-2 py-0.5 text-xs">
                {{ x.message }}
              </span>
            </td>
          </tr>
          <tr v-if="!rows.length"><td colspan="4" class="p-6 text-center text-gray-400">لا توجد إنذارات</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import api from '../../api'
import friendlyError from '../../errors'
import { useStationStore } from '../../stores/station'

const stationStore = useStationStore()
const rows = ref([])
const error = ref('')
const fmt = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

onMounted(async () => {
  try {
    const { data } = await api.get('/reports/shipments-anomalies/', {
      params: { station: stationStore.currentStation },
    })
    rows.value = data?.rows || []
  } catch (e) {
    error.value = friendlyError(e)
  }
})
</script>
