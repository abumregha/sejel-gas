<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-bold text-gray-800">الشحنات</h2>
      <div class="flex items-center gap-2">
        <router-link to="/inventory/shipments/create?bulk=1" data-testid="shipment-new-bulk"
          class="bg-blue-50 text-blue-800 border border-blue-200 px-4 py-2 min-h-[44px] rounded-xl text-sm font-bold">+ عدة شحنات</router-link>
        <router-link to="/inventory/shipments/create" data-testid="shipment-new"
          class="bg-primary text-white px-4 py-2 min-h-[44px] rounded-xl text-sm font-bold">+ شحنة جديدة</router-link>
      </div>
    </div>

    <div v-if="error" class="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">{{ error }}</div>
    <div v-else-if="loading" class="text-sm text-gray-400 py-8 text-center">جارٍ التحميل…</div>
    <div v-else class="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
      <table class="w-full text-sm" dir="rtl">
        <thead class="bg-gray-50 text-gray-600">
          <tr>
            <th class="p-3 text-right">رقم الفاتورة</th>
            <th class="p-3 text-right">التاريخ</th>
            <th class="p-3 text-right">نوع الوقود</th>
            <th class="p-3 text-right">كمية الفاتورة (لتر)</th>
            <th class="p-3 text-right">الحالة</th>
            <th class="p-3 text-right">حالة الفاتورة</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.name" data-testid="shipment-row"
            class="border-t border-gray-100 cursor-pointer hover:bg-gray-50"
            @click="$router.push(`/inventory/shipments/${row.name}`)">
            <td class="p-3 font-semibold">{{ row.invoice_number || row.manual_invoice_number || '—' }}</td>
            <td class="p-3 tabular-nums">{{ row.shipment_date }}</td>
            <td class="p-3">{{ row.fuel_type }}</td>
            <td class="p-3 tabular-nums">{{ fmt(row.invoiced_qty) }}</td>
            <td class="p-3">{{ statusLabel(row.status) }}</td>
            <td class="p-3">{{ row.invoice_status === 'complete' ? 'مكتملة' : 'بانتظار الرقم' }}</td>
          </tr>
          <tr v-if="!rows.length">
            <td colspan="6" class="p-6 text-center text-gray-400">لا توجد شحنات مسجلة</td>
          </tr>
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
const loading = ref(true)
const error = ref('')
const fmt = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const statusLabel = (s) => ({
  scheduled: 'مجدولة', in_transit: 'في الطريق', received: 'مستلمة', undelivered: 'غير مسلّمة',
}[s] || s)

onMounted(async () => {
  try {
    const { data } = await api.get('/shipments/', {
      params: { station: stationStore.currentStation, limit_page_length: 0 },
    })
    rows.value = data?.results || []
  } catch (e) {
    error.value = friendlyError(e)
  } finally {
    loading.value = false
  }
})
</script>
