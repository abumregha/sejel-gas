const fs = require('fs')
const { chromium } = require('/root/projects/Sejel/sejel/e2e-tests/node_modules/playwright')
const fixtures = JSON.parse(fs.readFileSync('/tmp/sejel_walkthrough_fixtures.json', 'utf8'))
const OUT = '/tmp/opencode'

;(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] })

  // Print template → PNG (RTL A4, no financial or measurement fields)
  const printPage = await browser.newPage({ viewport: { width: 794, height: 1123 } })
  await printPage.goto('file:///tmp/sejel_shipment_station_report.html')
  await printPage.screenshot({ path: `${OUT}/shipment_station_report.png`, fullPage: true })
  await printPage.close()
  console.log('saved shipment_station_report.png')

  const views = [
    ['manager', fixtures.manager, '/app/inventory/shipments'],
    ['supervisor', fixtures.supervisor, '/app/simple/'],
    ['company', fixtures.company_bound, '/app/reports/shipments-monthly-company'],
  ]

  for (const [label, email, target] of views) {
    const context = await browser.newContext({ viewport: { width: 420, height: 900 } })
    await context.addInitScript((station) => {
      localStorage.setItem('sejel-current-station', station)
    }, fixtures.station_dep)
    const page = await context.newPage()
    try {
      await page.goto('http://127.0.0.1:8007/app/login/', { waitUntil: 'domcontentloaded' })
      await page.fill('input[type="text"]', email)
      await page.fill('input[type="password"]', fixtures.password)
      await page.click('button[type="submit"]')
      await page.waitForTimeout(2500)
      await page.goto(`http://127.0.0.1:8007${target}`, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(2500)
      const url = page.url()
      await page.screenshot({ path: `${OUT}/view_${label}.png`, fullPage: true })
      console.log(`saved view_${label}.png from ${url}`)
    } catch (err) {
      console.log(`FAILED ${label}: ${String(err).slice(0, 200)}`)
    }
    await context.close()
  }
  await browser.close()
})()
