// UAT-only verification for the dashboard deposit-balance indicator, the balance
// record screen, older-user readability, and a real axe-core WCAG scan.
//   QA_BASE=http://localhost:8007 node qa-a11y-verify.js
const { launch, login, nav, step, summary, BASE } = require('./helpers')

const AXE = require.resolve('axe-core/axe.min.js')
const STATION = process.env.QA_STATION || 'm56csa5v1d' // UAT walkthrough station with deposits enabled
const SHOTS = '/tmp/sejel-verify-shots'

async function axeScan(page, label) {
  await page.addScriptTag({ path: AXE })
  const res = await page.evaluate(async () =>
    await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    })
  )
  const serious = res.violations.filter((x) => x.impact === 'critical' || x.impact === 'serious')
  step(`axe ${label}: no critical/serious violations (total=${res.violations.length}, serious=${serious.length})`, serious.length === 0)
  for (const x of res.violations) {
    console.log(`   - [${x.impact}] ${x.id}: ${x.help} (${x.nodes.length} node(s))`)
    for (const n of x.nodes.slice(0, 4)) console.log(`       ${n.target.join(' ')} :: ${(n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 140)}`)
  }
}

;(async () => {
  const { browser, page } = await launch({ viewport: { width: 1366, height: 900 } })
  const failedRequests = []
  // /api/auth/me/ legitimately 401s before login; only real API failures matter.
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/api/auth/me/')) failedRequests.push(`${r.status()} ${r.url()}`)
  })
  await login(page)

  await page.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' })
  await page.evaluate((s) => localStorage.setItem('sejel-current-station', s), STATION)
  await page.goto(BASE + '/app/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)

  const card = page.locator('[data-testid="deposit-balance-card"]')
  step('dashboard: deposit balance indicator renders', (await card.count()) > 0)
  step('dashboard: today panel renders', (await page.locator('[data-testid="today-panel"]').count()) > 0)
  if (await card.count()) {
    const txt = (await card.innerText()).replace(/\s+/g, ' ')
    step('dashboard: shows remaining 50,000 after arrival', txt.includes('50,000'), txt.slice(0, 90))
  }
  await page.screenshot({ path: SHOTS + '/uat-dashboard-balance.png', fullPage: true })
  await axeScan(page, 'dashboard')

  // Balance record screen (client-side nav keeps the selected station)
  await nav(page, '/reports/deposit-balance')
  await page.waitForTimeout(1200)
  const record = page.locator('[data-testid="deposit-balance-record"]')
  step('balance record screen renders', (await record.count()) > 0)
  const recTxt = (await record.innerText()).replace(/\s+/g, ' ')
  console.log('   record text: ' + recTxt.slice(0, 200))
  step('balance record lists an arrival deduction', recTxt.includes('خصم شحنة مستلمة'))
  step('balance record lists a pending shipment', recTxt.includes('بانتظار الاستلام'))
  await page.screenshot({ path: SHOTS + '/uat-deposit-balance-record.png', fullPage: true })
  await axeScan(page, 'balance record')

  // Simple Mode (operator phone view) + older-user readability check
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const mpage = await mobile.newPage()
  await mpage.goto(BASE + '/login/', { waitUntil: 'domcontentloaded' })
  await mpage.locator('input').nth(0).fill('admin@sejel.ly')
  await mpage.locator('input').nth(1).fill('admin123')
  await mpage.locator('button[type="submit"]').click()
  await mpage.waitForTimeout(1500)
  await mpage.evaluate((s) => localStorage.setItem('sejel-current-station', s), STATION)
  await mpage.goto(BASE + '/app/simple', { waitUntil: 'networkidle' })
  await mpage.waitForTimeout(1200)
  console.log('   simple url: ' + mpage.url())
  const minFont = await mpage.evaluate(() => {
    let min = 99
    for (const el of document.querySelectorAll('body *')) {
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())
      if (!own) continue
      const px = parseFloat(getComputedStyle(el).fontSize)
      if (px) min = Math.min(min, px)
    }
    return min
  })
  step(`simple mode: smallest visible text >= 12px (min=${minFont}px)`, minFont >= 12 && minFont !== 99)
  await mpage.screenshot({ path: SHOTS + '/uat-simple-mode-mobile.png', fullPage: true })
  await axeScan(mpage, 'simple mode')

  step('no failed API requests on UAT', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '))
  await browser.close()
  summary()
})().catch((e) => { console.error(e); process.exit(1) })
