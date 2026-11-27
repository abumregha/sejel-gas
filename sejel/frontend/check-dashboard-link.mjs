import fs from 'node:fs'

const src = fs.readFileSync(new URL('./src/views/dashboard/DashboardView.vue', import.meta.url), 'utf8')
const checks = [
  ['no undefined selectedDate', !src.includes('selectedDate')],
  ['uses shipmentDate', src.includes('shipmentDate')],
  ['points to unified shipment form', src.includes('/inventory/shipments/create')],
]
for (const [label, ok] of checks) console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}`)
if (checks.some(([, ok]) => !ok)) process.exit(1)
