// UAT-only E2E verification for bulk shipment entry (multiple arrivals in one
// pass). Uses the real UI form and checks the resulting documents via the API.
//   QA_BASE=http://localhost:8007 node qa-bulk-shipments.js
const { launch, login, apiGet, step, summary, BASE } = require('./helpers')
const AXE = require.resolve('axe-core/axe.min.js')
const STATION = process.env.QA_STATION || 'm56csa5v1d'
const SHOTS = '/tmp/sejel-verify-shots'
const RUN = 'BULK-' + Date.now().toString(36).toUpperCase()

;(async () => {
  const { browser, page } = await launch({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 200)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)) })
  const failed = []
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/api/auth/me/')) failed.push(`${r.status()} ${r.url()}`)
  })
  await login(page)
  await page.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' })
  await page.evaluate((s) => localStorage.setItem('sejel-current-station', s), STATION)
  await page.goto(BASE + '/app/inventory/shipments/create?bulk=1', { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid="shipment-bulk-form"]', { timeout: 12000 }).catch(() => {})

  const form = page.locator('[data-testid="shipment-bulk-form"]')
  step('bulk mode opens from ?bulk=1', (await form.count()) > 0)
  if (!(await form.count())) { await browser.close(); return summary() }
  step('starts with two rows', (await page.locator('[data-testid^="bulk-row-"]').count()) === 2)
  step('toggle shows «عدة شحنات» selected', (await page.locator('[data-testid="shipment-mode-bulk"]').getAttribute('class')).includes('bg-primary'))

  const fuel = await page.locator('[data-testid="bulk-fuel-1"] option').nth(1).getAttribute('value')
  async function fillRow(n, qty, inv) {
    await page.locator(`[data-testid="bulk-fuel-${n}"]`).selectOption(fuel)
    await page.locator(`[data-testid="bulk-qty-${n}"]`).fill(String(qty))
    await page.locator(`[data-testid="bulk-measured-${n}"]`).fill(String(qty))
    await page.locator(`[data-testid="bulk-invoice-${n}"]`).fill(inv)
  }

  await fillRow(1, 1000, RUN + '-1')
  await fillRow(2, 1200, RUN + '-2')

  // add a third row, then remove it
  await page.locator('[data-testid="bulk-add-row"]').click()
  step('«إضافة شحنة أخرى» adds a third row', (await page.locator('[data-testid^="bulk-row-"]').count()) === 3)
  await page.locator('[data-testid="bulk-remove-3"]').click()
  step('remove button deletes the row', (await page.locator('[data-testid^="bulk-row-"]').count()) === 2)

  // client-side validation: incomplete row 2 must be reported
  await page.locator('[data-testid="bulk-qty-2"]').fill('0')
  await page.locator('[data-testid="bulk-save"]').click()
  await page.waitForTimeout(300)
  const val = await page.locator('[data-testid="bulk-summary"]').innerText().catch(() => '')
  step('client validation rejects an invalid row', val.includes('الشحنة 2'), val)

  await fillRow(2, 1200, RUN + '-2')
  await page.screenshot({ path: SHOTS + '/uat-bulk-shipments-form.png', fullPage: true })

  await page.addScriptTag({ path: AXE })
  const axe = await page.evaluate(async () =>
    (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
      .violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
      .map((v) => v.id))
  step(`axe: no critical/serious violations on bulk form (${axe.join(',') || 'none'})`, axe.length === 0)

  await page.locator('[data-testid="bulk-save"]').click()
  await page.waitForTimeout(1600)
  const apiRows = await apiGet(page, 'shipments/?limit_page_length=0') || []
  const all = Array.isArray(apiRows) ? apiRows : (apiRows.results || [])
  const rows = all.filter((r) => String(r.invoice_number || '').startsWith(RUN + '-'))
  step('both shipments saved in one call', rows.length === 2, rows.map((r) => `${r.invoice_number}:${r.invoiced_qty}`).join(', '))
  step('all rows share the same station', rows.every((r) => r.station === STATION))

  // single-form toggle still works
  await page.goto(BASE + '/app/inventory/shipments/create', { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid="shipment-mode-toggle"]', { timeout: 8000 }).catch(() => {})
  step('single shipment mode remains available', (await page.locator('[data-testid="shipment-save"]').count()) > 0)
  await page.locator('[data-testid="shipment-mode-bulk"]').click()
  step('toggle switches to bulk mode', (await page.locator('[data-testid="shipment-bulk-form"]').count()) > 0)

  step('no failed API requests on UAT', failed.length === 0, failed.slice(0, 3).join(' | '))
  await browser.close()
  summary()
})().catch((e) => { console.error(e); process.exit(1) })
