<template>
  <div class="min-h-screen flex" dir="rtl">
    <!-- Desktop Sidebar — always open (client request: the collapsed icon rail
         was confusing). `sidebarOpen` now only controls the mobile drawer. -->
    <aside
      :class="[
        'fixed top-0 right-0 h-full bg-gray-900 text-white z-40 transition-all duration-300 overflow-y-auto overflow-x-hidden',
        sidebarOpen ? 'w-64' : 'w-0 lg:w-64 invisible lg:visible'
      ]"
    >
      <div class="p-2">
        <!-- Logo -->
        <div class="flex items-center gap-2 mb-3 px-2">
          <span class="text-xl font-bold">سجل</span>
        </div>

        <!-- Global station selector: one major selector for all functions -->
        <div class="mb-4 px-1" data-tour="station-selector">
          <div class="text-[11px] text-gray-400 mb-1 px-1">المحطة الحالية</div>
          <div v-if="stationStore.isBound" class="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm">
            <div class="font-semibold text-white truncate">{{ stationStore.currentStationName || auth.user?.station_id || 'محطتك' }}</div>
            <div class="text-[11px] text-gray-400 mt-0.5">محطة مرتبطة بحسابك</div>
          </div>
          <div v-else>
            <select
              v-model="selectedStation"
              @change="onStationChange"
              aria-label="المحطة الحالية"
              class="w-full bg-gray-800 border border-gray-700 text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="" disabled>اختر المحطة...</option>
              <option v-for="s in stationStore.stations" :key="s.name" :value="s.name">
                {{ s.station_name || s.name }}
              </option>
            </select>
            <div v-if="!stationStore.stations.length && !stationStore.loading" class="text-xs text-gray-400 mt-1 px-1">لا توجد محطات</div>
          </div>
        </div>
        <!-- Nav links (grouped + role-filtered, Q1/Q3) — icons AND labels always visible -->
        <nav class="space-y-1" aria-label="القائمة الرئيسية" data-tour="nav">
          <template v-for="(group, gi) in navGroups" :key="gi">
            <div v-if="group.title" class="sidebar-section-title">{{ group.title }}</div>
            <template v-for="item in group.items" :key="item.to || item.action">
              <router-link v-if="!item.action" :to="item.to"
                class="sidebar-link" :class="{ active: isActive(item.to) }"
                :title="item.label"
                @click="onNavClick"
              >
                <span class="w-6 text-center shrink-0">{{ item.icon }}</span>
                <span>{{ item.label }}</span>
              </router-link>
              <button v-else type="button" class="sidebar-link w-full text-right"
                :title="item.label" @click="replayTour(); onNavClick()">
                <span class="w-6 text-center shrink-0">{{ item.icon }}</span>
                <span>{{ item.label }}</span>
              </button>
            </template>
          </template>
        </nav>
      </div>
    </aside>

    <!-- Overlay for mobile -->
    <div v-if="sidebarOpen" class="fixed inset-0 bg-black/50 z-30 lg:hidden" @click="sidebarOpen = false" />

    <!-- Main content -->
    <!-- overflow-x-clip: one long unbreakable token (e.g. a stretched meter
         code) must never widen the whole page on phones. `clip` (not hidden)
         keeps position:sticky/-fixed working since no scroll container is created.
         min-w-0: this is the flex child that must be allowed to shrink below its
         content width. Without it the automatic minimum size of a flex item is
         its content's min-content width, so any wide child (a table, a long row)
         pushes the whole app wider than the phone — the root cause of the page-
         level horizontal scroll on 390px screens. -->
    <div class="flex-1 min-w-0 min-h-screen overflow-x-clip lg:mr-64">
      <!-- Top Bar -->
      <header class="sticky top-0 bg-white border-b border-gray-200 z-20 h-14 flex items-center gap-2 px-3 sm:px-4 justify-between">
        <div class="flex items-center gap-2 sm:gap-3 min-w-0">
          <!-- Hamburger: mobile drawer toggle only (desktop menu never collapses) -->
          <button @click="sidebarOpen = !sidebarOpen" :aria-label="sidebarOpen ? 'إخفاء القائمة' : 'إظهار القائمة'" :title="sidebarOpen ? 'إخفاء القائمة' : 'إظهار القائمة'" class="shrink-0 grid place-items-center w-11 h-11 rounded-lg hover:bg-gray-100 lg:hidden">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <!-- Back button (client request) — hidden on the home page -->
          <button v-if="canGoBack" @click="router.back()" title="رجوع" aria-label="رجوع"
            class="shrink-0 min-w-11 min-h-11 px-2 rounded-lg hover:bg-gray-100 text-gray-600 flex items-center gap-1">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
            <span class="text-sm hidden sm:inline">رجوع</span>
          </button>
          <h1 class="text-base sm:text-lg font-bold text-gray-800 truncate min-w-0">سجل — نظام إدارة محطات الوقود</h1>
        </div>
        <div class="flex items-center gap-2 sm:gap-3 shrink-0">
          <!-- Always-available guided tour: a visible button, not only the
               first-login prompt. -->
          <button @click="replayTour" data-testid="header-tour-button" data-tour="tour-button"
            aria-label="جولة تعريفية" title="جولة تعريفية: دليل تفاعلي يشرح النظام خطوة بخطوة"
            class="shrink-0 min-h-11 px-3 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 flex items-center gap-2">
            <span class="text-lg leading-none" aria-hidden="true">🎓</span>
            <span class="text-sm font-bold hidden sm:inline">جولة تعريفية</span>
          </button>
          <span class="text-sm text-gray-500 hidden sm:block">{{ auth.user?.first_name || auth.user?.username }}</span>
          <span class="badge badge-blue text-xs">{{ roleLabel }}</span>
          <button @click="handleLogout" aria-label="تسجيل خروج" title="تسجيل خروج" class="shrink-0 grid place-items-center w-11 h-11 text-gray-400 hover:text-red-500 rounded-lg hover:bg-gray-100">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </header>

      <!-- Page content. `min-w-0` here too, and the bottom padding clears the
           fixed mobile nav so the last card is never hidden behind it. -->
      <main class="min-w-0 p-3 sm:p-4 lg:p-6 pb-36 lg:pb-6">
        <router-view />
      </main>
    </div>

    <!-- Mobile Bottom Nav -->
    <nav class="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-30 lg:hidden h-16 flex items-center justify-around">
      <router-link v-for="item in mobileNavItems" :key="item.to" :to="item.to"
        class="bottom-nav-item" :class="{ active: isActive(item.to) }"
      >
        <span class="text-xl">{{ item.icon }}</span>
        <span>{{ item.label }}</span>
      </router-link>
    </nav>

    <!-- Confirmation of the last save. Rendered at layout level so it survives
         the redirect that follows a successful save. -->
    <Transition name="toast">
      <div v-if="toast.visible" data-testid="global-toast"
        :role="toast.type === 'error' ? 'alert' : 'status'"
        :aria-live="toast.type === 'error' ? 'assertive' : 'polite'"
        class="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 border"
        :class="toast.type === 'error'
          ? 'bg-red-50 text-red-700 border-red-200'
          : 'bg-emerald-50 text-emerald-700 border-emerald-200'">
        <svg v-if="toast.type === 'error'" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
        <svg v-else class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
        </svg>
        <span>{{ toast.message }}</span>
        <button v-if="toast.type === 'error'" data-testid="global-toast-close"
          class="mr-1 text-current opacity-70 hover:opacity-100" aria-label="إغلاق"
          @click="dismiss">✕</button>
      </div>
    </Transition>

    <!-- Client-experience feedback widget (bottom corner) -->
    <UxFeedbackWidget />

    <!-- Guided tour overlay (first login + «الجولة التعريفية» in the sidebar) -->
    <TourOverlay />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useStationStore } from '../stores/station'
import UxFeedbackWidget from '../components/UxFeedbackWidget.vue'
import TourOverlay from '../components/TourOverlay.vue'
import { useToast } from '../composables/useToast'
import { useTour } from '../composables/useTour'

const { toast, dismiss } = useToast()
const { maybeAutostart, replay } = useTour()

const auth = useAuthStore()
const stationStore = useStationStore()
const router = useRouter()
const route = useRoute()
const sidebarOpen = ref(false)
const selectedStation = ref(stationStore.currentStation)

watch(() => stationStore.currentStation, (v) => { selectedStation.value = v || '' })

function onStationChange() {
  if (!selectedStation.value) return
  if (selectedStation.value === stationStore.currentStation) return
  stationStore.setCurrent(selectedStation.value)
  // Reload to apply station context to all functions/views cleanly
  window.location.reload()
}

onMounted(async () => {
  if (!stationStore.loaded) await stationStore.init()
  selectedStation.value = stationStore.currentStation
  // First visit: offer the tour for this user's journey (once, per tour key).
  maybeAutostart('dashboard')
})

// History-aware back button: only meaningful if there is in-app history
// beyond the current entry (vue-router tracks position in history.state).
const canGoBack = computed(() => {
  const pos = history.state?.position ?? router.options?.history?.state?.position
  return route.path !== '/' && (pos === undefined || pos > 0)
})
const onNavClick = () => {
  // collapse only on mobile (icon rail stays on desktop)
  if (window.innerWidth < 1024) sidebarOpen.value = false
}

// «الجولة التعريفية»: replay the tour for this screen, any time.
function replayTour() {
  replay('dashboard')
}

const roleLabel = computed(() => {
  const labels = { admin: 'مدير النظام', owner: 'مالك', supervisor: 'مشرف', finance: 'مالي', company: 'شركة التوريد' }
  return labels[auth.role] || auth.role
})

const isActive = (path) => {
  // The setup wizard is its own page — don't double-highlight "المحطات"
  if (path === '/stations' && route.path.startsWith('/stations/setup-wizard')) return false
  return route.path === path || route.path.startsWith(path + '/')
}

// Role-based visibility (Q3). `roles` omitted = everyone. Admin sees all.
// Infrastructure lists (islands/machines/meters/tanks) are managed inside the
// station page tabs + wizard, so they're no longer in the nav (Q2).
// `owner` counts as manager-level (role-mismatch fix — utils/roles.js).
const can = (roles) => !roles || auth.isAdmin || roles.includes(auth.role)
  || (auth.role === 'owner' && roles.includes('manager'))

const navGroups = computed(() => {
  const groups = [
    {
      title: null,
      items: [{ to: '/', icon: '🏠', label: 'الرئيسية' }],
    },
    {
      title: 'العمليات',
      items: [
        { to: '/readings', icon: '🎯', label: 'قراءات المضخات' },
        // Triage: the deletion log, setup wizard, station-day view, employees
        // and shift definitions left the sidebar — every route still works by
        // direct URL and is linked from its natural screen (ReadingsView,
        // StationList, the Shifts list/day toggle).
        { to: '/shifts', icon: '🔄', label: 'المناوبات' },
        { to: '/stations', icon: '⛽', label: 'المحطات', roles: ['admin', 'manager'] },
      ],
    },
    {
      title: 'المالية',
      items: [
        // Triage: the hub stays, plus the two daily-use entries. Cash,
        // vouchers, POS, settlements, deposits, daily sales and fuel prices
        // are reachable from the hub (and by direct URL) — they were noise
        // next to the daily items.
        { to: '/finance', icon: '💰', label: 'المالية', roles: ['admin', 'manager', 'finance'] },
        { to: '/finance/income', icon: '📥', label: 'إدخال إيرادات' },
        { to: '/finance/expenses', icon: '🧾', label: 'المصروفات', roles: ['admin', 'manager', 'finance'] },
      ],
    },
    {
      title: 'المخزون',
      items: [
        // Triage: one hub instead of 7 sidebar entries. Transfers,
        // shortages, fuel-reconciliation, requests, shipment-schedules
        // remain reachable from the hub and by direct URL.
        { to: '/inventory', icon: '📦', label: 'المخزون' },
      ],
    },
    {
      title: 'التقارير',
      items: [
        // Triage: one hub instead of 8 sidebar entries. Gaps stays here —
        // it is an operational check, not a periodic report.
        { to: '/reports', icon: '📊', label: 'التقارير' },
        { to: '/reports/deposit-balance', icon: '💳', label: 'رصيد الودائع', roles: ['admin'], companyOnly: true },
        { to: '/shifts/gaps', icon: '🔍', label: 'فجوات العدادات', roles: ['admin', 'manager', 'supervisor'] },
      ],
    },
    {
      title: 'الإعدادات',
      items: [
        { to: '/settings/users', icon: '👤', label: 'إدارة المستخدمين', roles: ['admin'] },
        { to: '/settings/reference-data', icon: '🗂️', label: 'البيانات المرجعية', roles: ['admin', 'manager'] },
        { to: '/settings/marketing-companies', icon: '🏢', label: 'شركات التوريد', roles: ['admin', 'manager'], companyOnly: true },
      ],
    },
    {
      title: 'المساعدة',
      items: [
        { to: '#tour', action: 'tour', icon: '🎓', label: 'الجولة التعريفية' },
        { to: '/guide', icon: '📖', label: 'دليل الاستخدام' },
      ],
    },
  ]
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => can(i.roles) || (i.companyOnly && auth.role === 'company')),
    }))
    .filter((g) => g.items.length)
})

const mobileNavItems = [
  { to: '/', icon: '🏠', label: 'الرئيسية' },
  { to: '/readings', icon: '🎯', label: 'القراءات' },
  { to: '/shifts', icon: '🔄', label: 'المناوبات' },
  { to: '/finance/income', icon: '💰', label: 'الإيرادات' },
  { to: '/reports', icon: '📊', label: 'التقارير' },
]

const handleLogout = async () => {
  // Await: logout() now ends the session server-side, so redirecting first
  // would leave the POST racing the navigation.
  await auth.logout()
  router.push('/login/')
}
</script>
