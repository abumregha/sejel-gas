<template>
  <div class="space-y-5" data-testid="deposit-balance-record">
    <div>
      <h2 class="text-xl font-bold flex items-center gap-2 text-gray-800">
        <Icon name="wallet" :size="24" class="text-primary" />
        سجل رصيد الودائع
      </h2>
      <p class="text-sm text-gray-600 mt-1" v-if="stationName">المحطة: {{ stationName }}</p>
    </div>

    <div v-if="loading" class="text-center py-12 text-gray-600 text-base" role="status">جارٍ تحميل الرصيد…</div>
    <div v-else-if="error" class="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 text-base" role="alert">
      {{ error }}
    </div>
    <div v-else-if="!data?.enabled" class="bg-white rounded-2xl border border-gray-200 p-6 text-base text-gray-700">
      الودائع غير مفعّلة لهذه المحطة.
    </div>

    <template v-else>
      <!-- Big, plain-language balance indicator -->
      <section class="bg-white rounded-2xl border-2 p-5 sm:p-6 shadow-sm"
        :class="data.balance < 0 ? 'border-red-300 bg-red-50/40' : 'border-emerald-300 bg-emerald-50/40'"
        data-testid="deposit-balance-current">
        <div class="flex items-center gap-3 text-base font-bold text-gray-800">
          <Icon name="wallet" :size="26" :class="data.balance < 0 ? 'text-red-600' : 'text-emerald-700'" />
          الرصيد المتبقي بعد استلام الشحنات
        </div>
        <div class="text-3xl sm:text-4xl font-bold tabular-nums mt-3"
          :class="data.balance < 0 ? 'text-red-700' : 'text-emerald-800'">
          {{ money(data.balance) }}
        </div>
        <div v-if="data.last_arrival" class="mt-4 bg-white rounded-xl border border-gray-200 px-4 py-3 text-base text-gray-700">
          <div class="flex items-center gap-2 font-semibold">
            <Icon name="truck" :size="20" class="text-red-600" />
            آخر خصم عند استلام شحنة: {{ money(data.last_arrival.amount) }}
          </div>
          <div class="text-sm text-gray-600 mt-1">
            {{ data.last_arrival.date }} · فاتورة {{ data.last_arrival.reference }}
          </div>
        </div>
        <div v-else class="mt-4 text-base text-gray-600">
          لم تُستلم أي شحنة مرتبطة بوديعة بعد.
        </div>
        <div v-if="data.pending_total > 0" class="mt-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2">
          شحنات بانتظار الاستلام (لم تُخصم بعد): {{ money(data.pending_total) }}
        </div>
      </section>

      <!-- Small summary strip -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-base">
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <div class="text-sm text-gray-600">مجموع الودائع</div>
          <div class="font-bold tabular-nums text-lg text-emerald-700 mt-1">{{ money(data.deposit_total) }}</div>
        </div>
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <div class="text-sm text-gray-600">مجموع ما خُصم عند الاستلام</div>
          <div class="font-bold tabular-nums text-lg text-red-700 mt-1">{{ money(data.deducted_total) }}</div>
        </div>
      </div>

      <!-- Chronological record, newest first -->
      <section class="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <h3 class="text-lg font-bold text-gray-800 px-5 py-4 border-b border-gray-200 flex items-center gap-2">
          <Icon name="report" :size="20" class="text-primary" />
          حركات الرصيد
        </h3>
        <div v-if="!data.entries.length" class="p-6 text-base text-gray-600">لا توجد حركات مسجلة بعد.</div>
        <ul v-else class="divide-y divide-gray-100">
          <li v-for="(e, i) in data.entries" :key="i" class="px-4 sm:px-5 py-4 flex items-start gap-3 min-h-[64px]">
            <span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              :class="e.type === 'deposit'
                ? 'bg-emerald-100 text-emerald-700'
                : e.deducted ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'">
              <Icon :name="e.type === 'deposit' ? 'banknote' : 'truck'" :size="20" />
            </span>
            <div class="min-w-0 flex-1">
              <div class="font-bold text-base text-gray-800">{{ e.label }}</div>
              <div class="text-sm text-gray-600 mt-0.5">{{ e.reference }} · {{ e.date }}</div>
            </div>
            <div class="text-left shrink-0">
              <div class="font-bold tabular-nums text-base"
                :class="e.type === 'deposit' ? 'text-emerald-700' : e.deducted ? 'text-red-700' : 'text-amber-800'">
                {{ e.type === 'deposit' ? '+' : e.deducted ? '−' : '' }}{{ money(e.amount) }}
              </div>
              <div v-if="e.balance !== null && e.balance !== undefined" class="text-sm text-gray-600 tabular-nums">
                الرصيد بعدها: {{ money(e.balance) }}
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import api from '../../api'
import Icon from '../../components/dashboard/Icon.vue'
import { useStationStore } from '../../stores/station'

const stationStore = useStationStore()
const data = ref(null)
const loading = ref(false)
const error = ref('')
const stationName = computed(() => data.value?.station_name || stationStore.currentStationName)

function money(v) {
  return Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' د.ل'
}

async function load() {
  if (!stationStore.currentStation) {
    data.value = null
    return
  }
  loading.value = true
  error.value = ''
  try {
    const { data: res } = await api.get('/reports/deposit-balance/', {
      params: { station: stationStore.currentStation },
    })
    data.value = res
  } catch (e) {
    error.value = e.response?.data?.exception || 'تعذر تحميل سجل الرصيد'
    data.value = null
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  if (!stationStore.loaded) await stationStore.init()
  await load()
})
watch(() => stationStore.currentStation, load)
</script>
