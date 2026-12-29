import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/login/',
    component: () => import('../views/auth/LoginView.vue'),
    meta: { public: true },
  },
  // Simple Mode — daily operator UI. Own layout, no sidebar, no Manager Mode
  // chrome. Old routes remain fully working (Manager Mode).
  {
    path: '/simple',
    component: () => import('../layouts/SimpleLayout.vue'),
    children: [
      { path: '', name: 'simple-home', component: () => import('../views/simple/SimpleHome.vue') },
      { path: 'readings', name: 'simple-readings', component: () => import('../views/simple/SimpleReadings.vue') },
      { path: 'income', name: 'simple-income', component: () => import('../views/simple/SimpleIncome.vue') },
      { path: 'tank-reading', name: 'simple-tank-reading', component: () => import('../views/simple/SimpleTankReading.vue') },
      // Unified Shipment form also works in Simple Mode (phone width).
      { path: 'delivery', name: 'simple-delivery', component: () => import('../views/inventory/ShipmentForm.vue') },
    ],
  },
  {
    path: '/select-station/',
    component: () => import('../views/stations/SelectStationView.vue'),
    meta: { requiresAuth: true, selectStation: true },
  },
  {
    path: '/',
    component: () => import('../layouts/DefaultLayout.vue'),
    children: [
      { path: '', name: 'dashboard', component: () => import('../views/dashboard/DashboardView.vue') },

      // قراءات المضخات — primary pump/gun reading workflow (client prompt §9)
      { path: 'readings', name: 'readings', component: () => import('../views/readings/ReadingsView.vue') },
      { path: 'readings/deletions', name: 'reading-deletions', component: () => import('../views/readings/DeletionLogList.vue') },

      // Core - Stations
      { path: 'stations', name: 'stations', component: () => import('../views/stations/StationList.vue') },
      { path: 'stations/create', name: 'station-create', component: () => import('../views/stations/StationForm.vue') },
      { path: 'stations/setup-wizard', name: 'station-setup-wizard', component: () => import('../views/stations/StationSetupWizard.vue') },
      { path: 'stations/:id', name: 'station-detail', component: () => import('../views/stations/StationDetail.vue') },
      { path: 'stations/:id/edit', name: 'station-edit', component: () => import('../views/stations/StationForm.vue') },

      // Core - Islands
      { path: 'islands', name: 'islands', component: () => import('../views/islands/IslandList.vue') },
      { path: 'islands/create', name: 'island-create', component: () => import('../views/islands/IslandForm.vue') },
      { path: 'islands/:id/edit', name: 'island-edit', component: () => import('../views/islands/IslandForm.vue') },

      // Core - Machines (pumps)
      { path: 'machines', name: 'machines', component: () => import('../views/machines/MachineList.vue') },
      { path: 'machines/create', name: 'machine-create', component: () => import('../views/machines/MachineForm.vue') },
      { path: 'machines/:id/edit', name: 'machine-edit', component: () => import('../views/machines/MachineForm.vue') },

      // Core - Meters
      { path: 'meters', name: 'meters', component: () => import('../views/meters/MeterList.vue') },
      { path: 'meters/create', name: 'meter-create', component: () => import('../views/meters/MeterForm.vue') },
      { path: 'meters/:id/edit', name: 'meter-edit', component: () => import('../views/meters/MeterForm.vue') },

      // Core - Tanks
      { path: 'tanks', name: 'tanks', component: () => import('../views/tanks/TankList.vue') },
      { path: 'tanks/create', name: 'tank-create', component: () => import('../views/tanks/TankForm.vue') },
      { path: 'tanks/:id', name: 'tank-detail', component: () => import('../views/tanks/TankDetail.vue') },
      { path: 'tanks/:id/edit', name: 'tank-edit', component: () => import('../views/tanks/TankForm.vue') },

      // Employees
      { path: 'employees', name: 'employees', component: () => import('../views/employees/EmployeeList.vue') },
      { path: 'employees/create', name: 'employee-create', component: () => import('../views/employees/EmployeeForm.vue') },
      { path: 'employees/:id/edit', name: 'employee-edit', component: () => import('../views/employees/EmployeeForm.vue') },

      // Shifts
      { path: 'shifts/definitions', name: 'definitions', component: () => import('../views/shifts/DefinitionList.vue') },
      { path: 'shifts/definitions/create', name: 'definition-create', component: () => import('../views/shifts/DefinitionForm.vue') },
      { path: 'shifts/definitions/:id/edit', name: 'definition-edit', component: () => import('../views/shifts/DefinitionForm.vue') },
      { path: 'shifts', name: 'shifts', component: () => import('../views/shifts/ShiftList.vue') },
      { path: 'shifts/day', name: 'shift-day', component: () => import('../views/shifts/ShiftDayView.vue') },
      { path: 'shifts/create', name: 'shift-create', component: () => import('../views/shifts/ShiftForm.vue') },
      { path: 'shifts/:id', name: 'shift-detail', component: () => import('../views/shifts/ShiftDetail.vue') },
      { path: 'shifts/:id/readings', name: 'shift-readings', component: () => import('../views/shifts/ReadingForm.vue') },
      { path: 'shifts/gaps', name: 'meter-gaps', component: () => import('../views/shifts/MeterGapReport.vue') },

      // Finance
      { path: 'finance', name: 'finance', component: () => import('../views/finance/FinanceIndex.vue') },
      { path: 'finance/income', name: 'income-entry', component: () => import('../views/finance/IncomeEntry.vue') },
      { path: 'finance/daily-sales', name: 'daily-sales', component: () => import('../views/finance/DailySales.vue') },
      { path: 'finance/fuel-prices', name: 'fuel-prices', component: () => import('../views/finance/FuelPriceList.vue') },
      { path: 'finance/cash', name: 'cash', component: () => import('../views/finance/CashList.vue') },
      { path: 'finance/vouchers', name: 'vouchers', component: () => import('../views/finance/VoucherList.vue') },
      { path: 'finance/pos', name: 'pos', component: () => import('../views/finance/POSList.vue') },
      { path: 'finance/expenses', name: 'expenses', component: () => import('../views/finance/ExpenseList.vue') },
      { path: 'finance/expenses/create', name: 'expense-create', component: () => import('../views/finance/ExpenseForm.vue') },
      { path: 'finance/expenses/:id/edit', name: 'expense-edit', component: () => import('../views/finance/ExpenseForm.vue') },
      { path: 'finance/settlements', name: 'settlements', component: () => import('../views/finance/SettlementList.vue') },
      { path: 'finance/settlements/create', name: 'settlement-create', component: () => import('../views/finance/SettlementForm.vue') },
      { path: 'finance/settlements/:id', name: 'settlement-detail', component: () => import('../views/finance/SettlementDetail.vue') },
      { path: 'finance/deposits', name: 'deposits', component: () => import('../views/finance/DepositList.vue') },
      { path: 'finance/deposits/create', name: 'deposit-create', component: () => import('../views/finance/DepositForm.vue') },
      { path: 'finance/deposits/:id/edit', name: 'deposit-edit', component: () => import('../views/finance/DepositForm.vue') },
      { path: 'finance/reconciliations', name: 'reconciliations', component: () => import('../views/finance/ReconciliationList.vue') },
      { path: 'finance/reconciliations/:id', name: 'reconciliation-detail', component: () => import('../views/finance/ReconciliationDetail.vue') },

      // Inventory
      { path: 'inventory', name: 'inventory-hub', component: () => import('../views/inventory/InventoryHub.vue') },
      // New Shipment DocType. Old delivery paths stay as aliases so existing
      // deep links keep working; the old screens are replaced by these two.
      { path: 'inventory/shipments', name: 'shipments', component: () => import('../views/inventory/ShipmentList.vue'), meta: { roles: ['admin', 'manager', 'finance', 'supervisor', 'company', 'owner'] } },
      { path: 'inventory/deliveries', name: 'deliveries', component: () => import('../views/inventory/ShipmentList.vue'), meta: { roles: ['admin', 'manager', 'finance', 'supervisor', 'company', 'owner'] } },
      { path: 'inventory/shipments/create', name: 'shipment-create', component: () => import('../views/inventory/ShipmentForm.vue'), meta: { roles: ['admin', 'manager', 'finance', 'supervisor', 'company', 'owner'] } },
      { path: 'inventory/deliveries/create', name: 'delivery-create', component: () => import('../views/inventory/ShipmentForm.vue'), meta: { roles: ['admin', 'manager', 'finance', 'supervisor', 'company', 'owner'] } },
      { path: 'inventory/shipments/:id', name: 'shipment-edit', component: () => import('../views/inventory/ShipmentForm.vue'), meta: { roles: ['admin', 'manager', 'finance', 'supervisor', 'company', 'owner'] } },
      { path: 'inventory/deliveries/:id', name: 'delivery-detail', component: () => import('../views/inventory/ShipmentForm.vue'), meta: { roles: ['admin', 'manager', 'finance', 'supervisor', 'company', 'owner'] } },
      { path: 'inventory/tank-readings', name: 'tank-readings', component: () => import('../views/inventory/TankReadingList.vue') },
      { path: 'inventory/transfers', name: 'transfers', component: () => import('../views/inventory/TransferList.vue') },
      { path: 'inventory/transfers/create', name: 'transfer-create', component: () => import('../views/inventory/TransferForm.vue') },
      { path: 'inventory/fuel-reconciliation', name: 'fuel-reconciliation', component: () => import('../views/inventory/FuelReconciliationList.vue') },
      { path: 'inventory/requests', name: 'delivery-requests', component: () => import('../views/inventory/RequestList.vue') },
      { path: 'inventory/requests/create', name: 'request-create', component: () => import('../views/inventory/RequestForm.vue') },
      { path: 'inventory/requests/:id', name: 'request-detail', component: () => import('../views/inventory/RequestDetail.vue') },

      // Reports
      { path: 'reports', name: 'report-hub', component: () => import('../views/reports/ReportHub.vue') },
      { path: 'reports/daily', name: 'report-daily', component: () => import('../views/reports/DailyReport.vue') },
      { path: 'reports/daily-statement', name: 'report-daily-statement', component: () => import('../views/reports/DailyStatementReport.vue') },
      { path: 'reports/monthly', name: 'report-monthly', component: () => import('../views/reports/MonthlyReport.vue') },
      { path: 'reports/inventory', name: 'report-inventory', component: () => import('../views/reports/InventoryReport.vue') },
      { path: 'reports/balance', name: 'report-balance', component: () => import('../views/reports/BalanceReport.vue'), meta: { roles: ['admin', 'company', 'owner'] } },
      { path: 'reports/deposit-balance', name: 'report-deposit-balance', component: () => import('../views/reports/BalanceRecordView.vue'), meta: { roles: ['admin', 'company', 'owner'] } },
      { path: 'reports/shipments-monthly-station', name: 'report-shipments-station', component: () => import('../views/reports/ShipmentStationReport.vue'), meta: { roles: ['admin', 'manager', 'finance', 'supervisor', 'company', 'owner'] } },
      { path: 'reports/shipments-monthly-company', name: 'report-shipments-company', component: () => import('../views/reports/ShipmentCompanyReport.vue'), meta: { roles: ['admin', 'company', 'owner'] } },
      { path: 'reports/shipments-anomalies', name: 'report-shipments-anomalies', component: () => import('../views/reports/ShipmentAnomaliesReport.vue'), meta: { roles: ['admin', 'company', 'owner'] } },

      // Settings
      { path: 'settings/users', name: 'users', component: () => import('../views/settings/UsersList.vue') },
      { path: 'settings/reference-data', name: 'reference-data', component: () => import('../views/settings/ReferenceData.vue') },
      { path: 'settings/marketing-companies', name: 'marketing-companies', component: () => import('../views/settings/MarketingCompanyList.vue'), meta: { roles: ['admin', 'manager', 'company', 'owner'] } },
      { path: 'settings/users/create', name: 'user-create', component: () => import('../views/settings/UserForm.vue') },
      { path: 'settings/users/:id/edit', name: 'user-edit', component: () => import('../views/settings/UserForm.vue') },
      { path: 'guide', name: 'guide', component: () => import('../views/guide/GuideView.vue') },
    ],
  },
]

const router = createRouter({
  history: createWebHistory('/app/'),
  routes,
})

import { useAuthStore } from '../stores/auth'
import { useStationStore } from '../stores/station'
import { canSee, isManagerLevel } from '../utils/roles'

router.beforeEach(async (to, from, next) => {
  if (to.meta.public) return next()
  const auth = useAuthStore()
  const stationStore = useStationStore()
  await auth.restore()
  if (!auth.isLoggedIn) {
    return next('/login/')
  }

  // Route-level role gate (client-side mirror; server checks remain authoritative).
  if (to.meta.roles && !canSee(auth.user, to.meta.roles)) {
    return next('/')
  }

  // Initialize station context (loads stations, enforces bound station)
  if (!stationStore.loaded) {
    await stationStore.init()
  } else {
    stationStore.ensureSelection()
  }

  // Landing split: supervisors/operators live in Simple Mode. Deep nav into
  // the Manager-Mode routes bounces them to Simple Mode home — they reach old
  // screens only through the Manager Mode link, which is rendered solely for
  // manager-level roles. The station picker is exempt: an unbound operator
  // must be able to pick a station, otherwise /simple -> /select-station/ ->
  // /simple would loop forever.
  const isStationPicker = to.path.startsWith('/select-station')
  if (!to.path.startsWith('/simple') && !isStationPicker && !isManagerLevel(auth.user)) {
    return next('/simple')
  }

  // When user logs in / uses app: require selecting a station to manage and view.
  // All functions operate within the selected station (isolated entity).
  const needsStation = !auth.stationId && !stationStore.currentStation
  if (to.meta.selectStation) {
    if (!needsStation) return next(to.query.redirect || '/')
    return next()
  }

  // When user logs in / uses app: require selecting a station to manage and view.
  // All functions operate within the selected station (isolated entity).
  if (needsStation && stationStore.stations.length > 0) {
    return next({ path: '/select-station/', query: { redirect: to.fullPath } })
  }

  next()
})

export default router
