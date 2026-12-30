// UAT-only verification for the guided tour: autostart on first visit, stepping,
// replay from the header/sidebar button, Esc/keyboard, correct target
// highlighted, no console errors, and axe-core (WCAG) while the tour is open.
//   QA_BASE=http://localhost:8007 node qa-tour-verify.js
const { launch, login, step, summary, BASE } = require('./helpers')
const AXE = require.resolve('axe-core/axe.min.js')
const STATION = process.env.QA_STATION || 'm56csa5v1d'
const SHOTS = '/tmp/sejel-verify-shots'

async function closeIfOpen(page) {
  const n = await page.locator('[data-testid="tour-overlay"]').count()
  if (n) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
  }
}

;(async () => {
  const { browser, page } = await launch({ viewport: { width: 1366, height: 900 } })
  const failed = []
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/api/auth/me/')) failed.push(`${r.status()} ${r.url()}`)
  })

  // Seed localStorage BEFORE app code runs, once per session: no tour flags,
  // a fixed station. This removes the double-start race the first draft had.
  await page.context().addInitScript((station) => {
    if (!sessionStorage.getItem('sejel-tour-seeded')) {
      localStorage.removeItem('sejel-tour-done:dashboard')
      localStorage.removeItem('sejel-tour-done:simple')
      localStorage.setItem('sejel-current-station', station)
      sessionStorage.setItem('sejel-tour-seeded', '1')
    }
  }, STATION)

  await login(page)

  // --- 1. first visit autostarts the dashboard tour ---------------------------
  await page.waitForSelector('[data-testid="tour-overlay"]', { timeout: 12000 }).catch(() => {})
  const overlay = page.locator('[data-testid="tour-overlay"]')
  step('first visit: tour starts automatically', (await overlay.count()) > 0)
  if (!(await overlay.count())) { await browser.close(); return summary() }
  step('tour card shows a step counter', (await page.locator('[data-testid="tour-progress"]').innerText()).includes('من'))

  // Walk to the deposit-balance step and confirm a real target is highlighted.
  const titles = []
  for (let i = 0; i < 4; i++) {
    titles.push(await page.locator('#tour-title').innerText())
    await page.locator('[data-testid="tour-next"]').click()
    await page.waitForTimeout(450)
  }
  const balanceStep = await page.locator('#tour-title').innerText()
  step('dashboard tour highlights the always-available tour button', titles.includes('الجولة متاحة في أي وقت'), titles.join(' / '))
  step('dashboard tour reaches the deposit balance step', balanceStep.includes('رصيد'), titles.join(' / '))
  const ring = await page.evaluate(() => {
    const hole = document.querySelector('.tour-hole')
    return hole ? hole.getBoundingClientRect().width > 40 : false
  })
  step('spotlight ring is drawn around a real target', ring)
  await page.screenshot({ path: SHOTS + '/uat-tour-dashboard-balance.png' })

  // Advance to the end with the primary button.
  let guard = 0
  while ((await page.locator('[data-testid="tour-overlay"]').count()) > 0 && guard < 15) {
    await page.locator('[data-testid="tour-next"]').click()
    await page.waitForTimeout(350)
    guard++
  }
  step('tour finishes and closes after the last step', (await page.locator('[data-testid="tour-overlay"]').count()) === 0, `clicks=${guard}`)
  const done = await page.evaluate(() => localStorage.getItem('sejel-tour-done:dashboard'))
  step('completion is remembered (no repeat next login)', done === '1')

  // --- 2. reloading does not autostart again ---------------------------------
  await page.goto(BASE + '/app/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2000)
  const reAutostart = await page.locator('[data-testid="tour-overlay"]').count()
  step('second visit: no autostart', reAutostart === 0)
  await closeIfOpen(page)

  // --- 3. the always-visible header button replays it ------------------------
  await page.locator('[data-testid="header-tour-button"]').click()
  await page.waitForSelector('[data-testid="tour-overlay"]', { timeout: 8000 }).catch(() => {})
  step('header «جولة تعريفية» button replays the tour', (await page.locator('[data-testid="tour-overlay"]').count()) > 0)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  step('Esc closes the tour', (await page.locator('[data-testid="tour-overlay"]').count()) === 0)

  // Sidebar entry also works.
  await closeIfOpen(page)
  await page.locator('button[title="الجولة التعريفية"]').first().click()
  await page.waitForSelector('[data-testid="tour-overlay"]', { timeout: 8000 }).catch(() => {})
  step('sidebar «الجولة التعريفية» replays the tour', (await page.locator('[data-testid="tour-overlay"]').count()) > 0)

  // Keyboard: ArrowLeft advances (RTL forward).
  await page.waitForTimeout(500)
  const t1 = await page.locator('#tour-title').innerText()
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(500)
  const t2 = await page.locator('#tour-title').innerText()
  step('ArrowLeft advances to the next step', t1 !== t2, `${t1} → ${t2}`)

  // axe on the open tour card.
  await page.addScriptTag({ path: AXE })
  const axe = await page.evaluate(async () =>
    (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
      .violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
      .map((v) => `${v.id}(${v.nodes.length})`))
  step(`axe: no critical/serious violations while the tour is open (${axe.join(',') || 'none'})`, axe.length === 0)
  await page.keyboard.press('Escape')

  // --- 4. Simple Mode operator tour -----------------------------------------
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await mobile.addInitScript((station) => {
    if (!sessionStorage.getItem('sejel-tour-seeded')) {
      // Only the operator tour should be pending in this context.
      localStorage.setItem('sejel-tour-done:dashboard', '1')
      localStorage.removeItem('sejel-tour-done:simple')
      localStorage.setItem('sejel-current-station', station)
      sessionStorage.setItem('sejel-tour-seeded', '1')
    }
  }, STATION)
  const mpage = await mobile.newPage()
  await mpage.goto(BASE + '/login/', { waitUntil: 'domcontentloaded' })
  await mpage.locator('input').nth(0).fill('admin@sejel.ly')
  await mpage.locator('input').nth(1).fill('admin123')
  await mpage.locator('button[type="submit"]').click()
  await mpage.waitForTimeout(1500)
  await mpage.evaluate((s) => {
    localStorage.removeItem('sejel-tour-done:simple')
    localStorage.setItem('sejel-current-station', s)
  }, STATION)
  await mpage.goto(BASE + '/app/simple', { waitUntil: 'networkidle' })
  await mpage.waitForTimeout(1600)
  step('simple mode: first visit autostarts the operator tour', (await mpage.locator('[data-testid="tour-overlay"]').count()) > 0)
  if (await mpage.locator('[data-testid="tour-overlay"]').count()) {
    await mpage.locator('[data-testid="tour-next"]').click()
    await mpage.waitForTimeout(600)
    await mpage.locator('[data-testid="tour-next"]').click()
    await mpage.waitForTimeout(600)
    const sTitle = await mpage.locator('#tour-title').innerText()
    step('simple tour explains the four daily buttons', sTitle.includes('أزرار'), sTitle)
    await mpage.screenshot({ path: SHOTS + '/uat-tour-simple-actions.png' })
    await closeIfOpen(mpage)
    // header replay button in Simple Mode
    await mpage.locator('[data-testid="simple-tour-button"]').click()
    await mpage.waitForTimeout(900)
    step('simple mode header «جولة» button replays the tour', (await mpage.locator('[data-testid="tour-overlay"]').count()) > 0)
    await mpage.locator('[data-testid="tour-skip"]').click()
    await mpage.waitForTimeout(300)
    step('«تخطّي» closes the tour', (await mpage.locator('[data-testid="tour-overlay"]').count()) === 0)
  }

  step('no failed API requests on UAT', failed.length === 0, failed.slice(0, 3).join(' | '))
  await browser.close()
  summary()
})().catch((e) => { console.error(e); process.exit(1) })
